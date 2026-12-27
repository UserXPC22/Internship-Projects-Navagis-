"""
load_routes.py - builds CANDIDATE route lines and saves them for review.

Usage:
    python load_routes.py                     # every route (KML + routes.json + drafts)
    python load_routes.py 62B 62C 13C         # only these routes
    python load_routes.py --dry-run           # validate everything, touch no database
    python load_routes.py --kml-only          # only the KML lines, skip other sources
    python load_routes.py --activate          # also make the saved KML lines the live
                                              # (is_active = TRUE) geometry for those routes
                                              # (only variant 'main' lines, never extras)
    python load_routes.py --replace-kml       # first delete the old KML candidates already
                                              # saved for the selected routes, so stale lines
                                              # from earlier parser runs don't stay behind
    python load_routes.py 01C --activate      # combine freely

Each KML entry carries a "variant" (written by parse_kml_folder.py):
    main      the primary outbound/inbound pair (or the single loop line)
    branchN   an extra reverse pair, e.g. a side branch
    extra     an unpaired line (shortcut, re-route)
Everything is saved, but only 'main' lines are ever activated. A KML entry with
direction "loop" is one line that serves both directions.

Route sources, highest priority first (a route_id found in an earlier source is
skipped in the later ones):
    route_data/routes_from_kml.json   KML-derived lines; a route_id may appear several
                                      times (one entry per direction / branch)
    route_data/routes.json            curated routes
    route_data/routes_draft.json      drafts

A route entry in routes.json / routes_draft.json can give its path in one of
four ways (checked in this order):

    "line":      [[lat, lng], ...]   your own finished line (e.g. lugarph's 13C)
    "trace":     [[lat, lng], ...]   a dense GPS-style trace; snapped to roads with
                                     OSRM map matching (best for 62B / 62C)
    "waypoints": ["Place name", [lat, lng], ...]   routed through, in order
    "stops":     ["Stop name", ...]  scraped stop names (least accurate)

Optional on any entry:  "direction": "outbound" | "inbound"

Nothing here is published. Candidates go into route_geometry_versions with
is_active = FALSE, and routes.geom is never touched.
"""
import json
import math
import re
import sys
import time
from pathlib import Path

import requests
from sqlalchemy import text
# SessionLocal is imported inside main() so --dry-run works without a database.

# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

HERE = Path(__file__).parent

DATA_DIR = HERE / "route_data"
KML_ROUTES = DATA_DIR / "routes_from_kml.json"
if not KML_ROUTES.exists() and (HERE / "routes_from_kml.json").exists():
    KML_ROUTES = HERE / "routes_from_kml.json"   # fallback: file sits next to the script
CURATED = DATA_DIR / "routes.json"
DRAFT = DATA_DIR / "routes_draft.json"
CACHE = DATA_DIR / "geocode_cache.json"
SOURCE_KML = "google_mymaps_kml_candidate"

OSRM_BASE = "https://router.project-osrm.org"

SOURCE_OSRM = "osrm_driving_candidate"
SOURCE_MATCH = "osrm_match_candidate"
SOURCE_MANUAL = "manual_line_candidate"

CEBU_CENTER = [10.3157, 123.8854]

# How far (metres) OSRM may move a point to reach a road. If no road is that
# close, OSRM now FAILS instead of quietly snapping to some far-away street.
WAYPOINT_SNAP_M = 40      # hand-written coordinates: should already be on a road
STOP_SNAP_M = 150         # geocoded landmarks can sit inside buildings
MATCH_SNAP_M = 30         # dense traces
WARN_SNAP_M = 25          # warn if a point had to move farther than this

CONTINUE_STRAIGHT = True  # no U-turns at waypoints (stops the little loops)
MAX_WAYPOINTS = 25        # stops-based routes: stops sampled per route
MIN_STOP_MATCH_RATIO = 0.6  # refuse stops-based routes if fewer stops are found
MATCH_CHUNK = 90          # public OSRM limits match requests to ~100 points


def load_cache():
    if not CACHE.exists():
        return {}
    data = json.loads(CACHE.read_text())
    # Old versions cached failed lookups as null, which made them fail forever.
    return {k: v for k, v in data.items() if v}


cache = load_cache()


def save_cache():
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_text(json.dumps(cache, indent=2, ensure_ascii=False))


# --------------------------------------------------
# DATABASE TABLE
# --------------------------------------------------

CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS route_geometry_versions (
    geometry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    route_id VARCHAR(20) NOT NULL
        REFERENCES routes(route_id) ON DELETE CASCADE,

    direction VARCHAR(20) DEFAULT 'unknown',

    variant VARCHAR(20) DEFAULT 'main',

    source VARCHAR(50) NOT NULL,

    source_reference TEXT,

    geom GEOGRAPHY(LINESTRING, 4326) NOT NULL,

    verification_status VARCHAR(30) DEFAULT 'unverified',

    confidence DECIMAL(4,3),

    verified_at TIMESTAMP,

    imported_at TIMESTAMP DEFAULT NOW(),

    is_active BOOLEAN DEFAULT FALSE,

    notes TEXT,

    CONSTRAINT valid_confidence CHECK (
        confidence IS NULL OR
        (confidence >= 0 AND confidence <= 1)
    )
);

-- the table may already exist from an earlier run without this column
ALTER TABLE route_geometry_versions
    ADD COLUMN IF NOT EXISTS variant VARCHAR(20) DEFAULT 'main';

CREATE INDEX IF NOT EXISTS route_geometry_versions_geom_idx
ON route_geometry_versions USING GIST (geom);

CREATE INDEX IF NOT EXISTS route_geometry_versions_route_idx
ON route_geometry_versions (route_id);
"""


# --------------------------------------------------
# DISTANCE AND COORDINATE HELPERS
# --------------------------------------------------

def distance_m(a, b):
    """Haversine distance in metres. Coordinates must be [lat, lng]."""
    radius = 6371000.0

    lat1 = math.radians(a[0])
    lat2 = math.radians(b[0])

    dlat = lat2 - lat1
    dlng = math.radians(b[1] - a[1])

    h = (
        math.sin(dlat / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    )

    return 2 * radius * math.asin(math.sqrt(h))


def validate_point(point, label):
    if not isinstance(point, (list, tuple)) or len(point) != 2:
        raise ValueError(f"Invalid coordinate for {label}: {point}")

    lat = float(point[0])
    lng = float(point[1])

    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        raise ValueError(f"Coordinates out of range for {label}: {point}")

    return [lat, lng]


def show(label, point):
    print(f"    {label[:42]:<42}{point[0]:.6f}, {point[1]:.6f}")


# --------------------------------------------------
# GEOCODING
# --------------------------------------------------

ABBREVIATIONS = {
    "avenue": "ave", "street": "st", "road": "rd", "boulevard": "blvd",
    "saint": "st", "santo": "sto", "extension": "ext", "highway": "hwy",
}

TRAILING_CITY = re.compile(r"[,\s]+(cebu city|cebu)\s*$", re.IGNORECASE)


def normalize(value):
    """Lower-case, drop a trailing 'Cebu'/'Cebu City', unify Ave/Avenue etc."""
    value = TRAILING_CITY.sub("", (value or "").strip()).lower()
    words = re.findall(r"[a-z0-9]+", value)
    return "".join(ABBREVIATIONS.get(w, w) for w in words)


def geocode(name):
    """
    Quiet geocoder: automatically accepts the best available Photon result 
    in Cebu without printing review warnings.
    """
    if not name:
        return None
        
    cleaned_name = name.strip()
    cache_key = cleaned_name.lower()
    
    if cache.get(cache_key):
        return cache[cache_key]

    # Quick alias overrides for common troublesome stops
    aliases = {
        "urgello st": "V. Urgello Street",
        "south western university": "Southwestern University PHINMA",
        "e. mall": "Elizabeth Mall",
        "e mall": "Elizabeth Mall",
        "l. kilat st": "Leon Kilat Street",
        "collonade supermarket": "Colonnade Mall",
        "brgy. parian": "Pari-an, Cebu City",
    }
    query_name = aliases.get(cleaned_name.lower(), cleaned_name)
    query = TRAILING_CITY.sub("", query_name)

    params = {
        "q": f"{query}, Cebu, Philippines",
        "limit": 5,
        "lang": "en",
        "lat": CEBU_CENTER[0],
        "lon": CEBU_CENTER[1],
        "bbox": "123.70,10.15,124.10,10.55",
    }

    try:
        response = requests.get(
            "https://photon.komoot.io/api/",
            params=params,
            headers={"User-Agent": "JeepGo-route-audit/1.0"},
            timeout=30,
        )
        response.raise_for_status()
    except requests.RequestException:
        return None

    time.sleep(0.5)

    coords_list = []
    for result in response.json().get("features", []):
        coordinates = result.get("geometry", {}).get("coordinates", [])
        if len(coordinates) == 2:
            lng, lat = map(float, coordinates)
            if 10.15 <= lat <= 10.55 and 123.70 <= lng <= 124.10:
                coords_list.append((lat, lng))

    if not coords_list:
        return None

    # Pick the coordinate closest to the Cebu city center
    point = list(min(coords_list, key=lambda p: distance_m(p, CEBU_CENTER)))
    cache[cache_key] = point
    save_cache()
    return point
# --------------------------------------------------
# RESOLVE WAYPOINTS & STOPS
# --------------------------------------------------

def resolve_waypoints(waypoints):
    """Resolve every waypoint in order. Strict: any failure stops the route."""
    points = []

    for index, waypoint in enumerate(waypoints):
        if isinstance(waypoint, (list, tuple)):
            point = validate_point(waypoint, f"waypoint {index + 1}")
            label = "(manual coordinate)"

        elif isinstance(waypoint, str):
            point = geocode(waypoint)

            if point is None:
                raise RuntimeError(
                    f"Could not geocode '{waypoint}'. "
                    "Replace it with verified [lat, lng] coordinates."
                )

            point = validate_point(point, waypoint)
            label = waypoint

        else:
            raise ValueError(f"Unsupported waypoint: {waypoint}")

        show(label, point)

        if points and distance_m(points[-1], point) < 5:
            print("    Skipped duplicate consecutive waypoint.")
            continue

        points.append(point)

    return points, f"Waypoints: {len(points)}."


def resolve_stops(stops):
    """
    Scraped stop lists: sample up to MAX_WAYPOINTS evenly spaced stops. If a
    name isn't found, try the stops next to it. Refuses the route when too few
    stops can be placed, instead of silently drawing a line from what's left.
    """
    n = len(stops)
    if n <= MAX_WAYPOINTS:
        picks = list(range(n))
    else:
        picks = sorted({
            round(i * (n - 1) / (MAX_WAYPOINTS - 1))
            for i in range(MAX_WAYPOINTS)
        })

    points, used = [], set()
    missed = substituted = 0

    for k in picks:
        found = False
        for cand in (k, k + 1, k - 1, k + 2, k - 2):
            if 0 <= cand < n and cand not in used:
                p = geocode(stops[cand])
                if p:
                    used.add(cand)
                    found = True
                    if cand != k:
                        substituted += 1
                    if not points or distance_m(points[-1], p) > 150:
                        show(stops[cand], p)
                        points.append(p)
                    break
        if not found:
            missed += 1
            print(f"    No usable stop near position {k + 1} ('{stops[k]}').")

    matched = len(picks) - missed
    print(f"    Stops placed: {matched}/{len(picks)} "
          f"({substituted} used a neighbouring stop).")

    if matched / len(picks) < MIN_STOP_MATCH_RATIO:
        raise RuntimeError(
            f"Only {matched} of {len(picks)} stops could be placed on the map. "
            "Add a 'waypoints' or 'trace' list with verified coordinates instead."
        )

    return points, (f"Stops placed: {matched}/{len(picks)}, "
                    f"{substituted} via a neighbouring stop.")


# --------------------------------------------------
# GEOMETRY VALIDATION
# --------------------------------------------------

def validate_line(coordinates):
    if not isinstance(coordinates, list) or len(coordinates) < 2:
        raise ValueError("Generated geometry has fewer than 2 points.")

    clean = []

    for coordinate in coordinates:
        if len(coordinate) != 2:
            raise ValueError(f"Invalid GeoJSON coordinate: {coordinate}")

        lng, lat = float(coordinate[0]), float(coordinate[1])

        if not (-180 <= lng <= 180 and -90 <= lat <= 90):
            raise ValueError(f"Invalid geometry coordinate: {coordinate}")

        point = [lng, lat]

        if not clean or point != clean[-1]:
            clean.append(point)

    if len(clean) < 2:
        raise ValueError("Geometry has fewer than 2 unique points.")

    return clean


def line_length_m(coordinates):
    total = 0.0
    for i in range(len(coordinates) - 1):
        a = [coordinates[i][1], coordinates[i][0]]
        b = [coordinates[i + 1][1], coordinates[i + 1][0]]
        total += distance_m(a, b)
    return total


def air_distance_m(points):
    return sum(distance_m(points[i], points[i + 1]) for i in range(len(points) - 1))


# --------------------------------------------------
# OSRM
# --------------------------------------------------

def osrm_get(url):
    """GET an OSRM URL and return its JSON, raising a readable error if it fails."""
    response = requests.get(url, timeout=90)
    try:
        data = response.json()
    except ValueError:
        response.raise_for_status()
        raise RuntimeError("OSRM returned a non-JSON response.")
    if data.get("code") != "Ok":
        raise RuntimeError(f"OSRM {data.get('code')}: {data.get('message', '')}")
    return data


def coord_string(points):
    # OSRM wants longitude,latitude
    return ";".join(f"{lng:.6f},{lat:.6f}" for lat, lng in points)


def osrm_route(points, radius):
    """Driving route through points, in order. Returns (coords, snap distances)."""
    radii = ";".join([str(radius)] * len(points))
    url = (
        f"{OSRM_BASE}/route/v1/driving/{coord_string(points)}"
        f"?overview=full&geometries=geojson"
        f"&continue_straight={'true' if CONTINUE_STRAIGHT else 'default'}"
        f"&radiuses={radii}"
    )
    data = osrm_get(url)
    snaps = [w.get("distance", 0.0) for w in data["waypoints"]]
    return data["routes"][0]["geometry"]["coordinates"], snaps


def osrm_match(trace):
    """
    Snap a dense [lat, lng] trace to the road network (map matching), in
    overlapping chunks. Returns (coords, average confidence 0-1, pieces).
    """
    coords, confidences, pieces = [], [], 0
    i = 0
    while i < len(trace) - 1:
        chunk = trace[i:i + MATCH_CHUNK]
        radii = ";".join([str(MATCH_SNAP_M)] * len(chunk))
        url = (
            f"{OSRM_BASE}/match/v1/driving/{coord_string(chunk)}"
            f"?overview=full&geometries=geojson&radiuses={radii}"
        )
        data = osrm_get(url)
        for m in data["matchings"]:
            pieces += 1
            confidences.append(m.get("confidence", 0.0))
            coords.extend(m["geometry"]["coordinates"])
        i += MATCH_CHUNK - 1
        time.sleep(0.5)
    return coords, (sum(confidences) / len(confidences) if confidences else None), pieces


# --------------------------------------------------
# ROUTE GEOMETRY GENERATION
# --------------------------------------------------

def line_for(route):
    """
    Returns (geometry, source, notes, confidence).
    Everything generated stays unverified until you check it on a map.
    """

    # 1. Finished line supplied by hand (e.g. exported from lugarph).
    if route.get("line"):
        coordinates = validate_line(
            [[float(p[1]), float(p[0])] for p in route["line"]]
        )
        if route.get("source_file"):
            feature = route.get("source_feature", "")
            notes = (
                f"Hand-drawn line from KML ({route['source_file']}"
                f"{': ' + feature if feature else ''}); not snapped to roads. "
                f"Points: {len(coordinates)}. "
                f"Length: {line_length_m(coordinates) / 1000:.2f} km."
            )
            return ({"type": "LineString", "coordinates": coordinates},
                    SOURCE_KML, notes, None)
        return (
            {"type": "LineString", "coordinates": coordinates},
            SOURCE_MANUAL,
            "Manually supplied line; requires route verification.",
            None,
        )

    # 2. Dense trace: map-match to the roads.
    if route.get("trace"):
        trace = [validate_point(p, f"trace point {i + 1}")
                 for i, p in enumerate(route["trace"])]
        if len(trace) < 2:
            raise ValueError("Trace has fewer than 2 points.")

        coords, confidence, pieces = osrm_match(trace)
        coordinates = validate_line(coords)
        road_m = line_length_m(coordinates)

        print(f"    Map-matched {len(trace)} trace points -> {road_m / 1000:.2f} km")
        print(f"    Match confidence: {confidence:.2f}" if confidence is not None
              else "    Match confidence: n/a")
        if pieces > 1:
            print(f"    WARNING: trace matched in {pieces} pieces; "
                  "check for jumps/gaps on the map.")

        notes = (
            "OSRM map-matched trace; not verified as an actual jeepney route. "
            f"Road distance: {road_m / 1000:.2f} km. "
            f"Trace points: {len(trace)}. Matched pieces: {pieces}."
        )
        return (
            {"type": "LineString", "coordinates": coordinates},
            SOURCE_MATCH,
            notes,
            round(confidence, 3) if confidence is not None else None,
        )

    # 3 / 4. Route through waypoints or sampled stops.
    if route.get("waypoints"):
        points, point_note = resolve_waypoints(route["waypoints"])
        radius = WAYPOINT_SNAP_M
    elif route.get("stops"):
        points, point_note = resolve_stops(route["stops"])
        radius = STOP_SNAP_M
    else:
        raise ValueError("Route has no line, trace, waypoints or stops.")

    if len(points) < 2:
        raise ValueError("Fewer than 2 valid route points.")

    raw, snaps = osrm_route(points, radius)
    coordinates = validate_line(raw)

    road_m = line_length_m(coordinates)
    air_m = air_distance_m(points)
    ratio = road_m / air_m if air_m else 0
    max_snap = max(snaps) if snaps else 0.0

    notes = (
        "OSRM driving-road candidate; not verified as an actual jeepney route. "
        f"Road distance: {road_m / 1000:.2f} km. "
        f"Waypoint straight-line distance: {air_m / 1000:.2f} km. "
        f"Ratio: {ratio:.2f}. Max snap: {max_snap:.0f} m. {point_note}"
    )

    print(f"    OSRM road distance: {road_m / 1000:.2f} km")
    print(f"    Waypoint air distance: {air_m / 1000:.2f} km")
    print(f"    Road/air ratio: {ratio:.2f}")

    far = [i + 1 for i, d in enumerate(snaps) if d > WARN_SNAP_M]
    if far:
        print(f"    WARNING: waypoint(s) {far} were moved more than "
              f"{WARN_SNAP_M} m to reach a road; check their coordinates.")

    if ratio > 1.8 or road_m > 40000:
        print("    WARNING: unusual route distance; inspect candidate.")

    return (
        {"type": "LineString", "coordinates": coordinates},
        SOURCE_OSRM,
        notes,
        None,
    )


# --------------------------------------------------
# MAIN
# --------------------------------------------------

def read_entries(path):
    """Read one route file. Missing file -> empty list."""
    if not path.exists():
        return []
    entries = json.loads(path.read_text())
    for r in entries:
        r["_file"] = str(path.name)
    return entries


def load_routes():
    kml = read_entries(KML_ROUTES)
    curated = read_entries(CURATED)
    drafts = read_entries(DRAFT)

    if not (kml or curated or drafts):
        raise FileNotFoundError(f"No route files found (looked for {KML_ROUTES})")

    routes, seen = list(kml), {r["route_id"] for r in kml}

    # A route_id can legitimately repeat inside one file (several directions or
    # branches), so we only skip IDs already provided by a higher-priority file.
    for group in (curated, drafts):
        routes += [r for r in group if r["route_id"] not in seen]
        seen |= {r["route_id"] for r in group}

    return routes


def main():
    flags = {a for a in sys.argv[1:] if a.startswith("-")}
    dry_run = "--dry-run" in flags
    activate = "--activate" in flags
    replace_kml = "--replace-kml" in flags
    wanted = {a.upper() for a in sys.argv[1:] if not a.startswith("-")}
    routes = load_routes()

    if "--kml-only" in flags:
        # skip stops/waypoint-based routes from routes.json and drafts
        routes = [r for r in routes if r.get("source_file")]

    if wanted:
        routes = [r for r in routes if r["route_id"].upper() in wanted]
        if not routes:
            print(f"No routes matched {sorted(wanted)}.")
            return

    failed, saved = [], []

    if dry_run:
        for route in routes:
            print(f"\n{route['route_id']} "
                  f"({route.get('direction', 'unknown')}, "
                  f"{route.get('variant', 'main')})  {route['route_name']}")
            try:
                geometry, source, notes, _ = line_for(route)
                print(f"    OK: {len(geometry['coordinates'])} points [{source}]")
                saved.append(route["route_id"])
            except Exception as error:
                failed.append((route["route_id"], str(error)))
                print(f"    FAILED: {error}")
        print(f"\nDRY RUN: {len(saved)} OK, {len(failed)} failed. Nothing written.")
        for route_id, error in failed:
            print(f"  {route_id}: {error}")
        return

    from database import SessionLocal

    cleared = set()   # route_ids whose old KML candidates were already deleted

    with SessionLocal.begin() as db:

        db.execute(text(CREATE_TABLE_SQL))

        for route in routes:
            route_id = route["route_id"]
            direction = route.get("direction", "unknown")
            variant = route.get("variant", "main")

            print(f"\n{route_id} ({direction}, {variant})  {route['route_name']}")

            try:
                geometry, source, notes, confidence = line_for(route)

                with db.begin_nested():
                    if replace_kml and source == SOURCE_KML and route_id not in cleared:
                        deleted = db.execute(
                            text("""
                                DELETE FROM route_geometry_versions
                                WHERE route_id = :route_id AND source = :kml
                            """),
                            {"route_id": route_id, "kml": SOURCE_KML},
                        ).rowcount
                        cleared.add(route_id)
                        print(f"    Removed {deleted} old KML candidate(s).")

                    db.execute(
                        text("""
                            INSERT INTO routes (
                                route_id, route_name, first_trip_time,
                                last_trip_time, base_fare, per_km_rate, status
                            )
                            VALUES (
                                :id, :name, :first, :last, :base, :per, 'review'
                            )
                            ON CONFLICT (route_id) DO NOTHING
                        """),
                        {
                            "id": route_id,
                            "name": route["route_name"][:100],
                            "first": route.get("first_trip", "05:00"),
                            "last": route.get("last_trip", "21:00"),
                            "base": route.get("base_fare", 13),
                            "per": route.get("per_km_rate", 1.8),
                        },
                    )

                    result = db.execute(
                        text("""
                            WITH candidate AS (
                                SELECT ST_SetSRID(
                                    ST_GeomFromGeoJSON(:geometry), 4326
                                )::geography AS geom
                            )
                            INSERT INTO route_geometry_versions (
                                route_id, direction, variant, source, source_reference,
                                geom, verification_status, confidence,
                                is_active, notes
                            )
                            SELECT
                                :route_id, :direction, :variant, :source, :source_reference,
                                candidate.geom, 'unverified', :confidence,
                                FALSE, :notes
                            FROM candidate
                            WHERE NOT EXISTS (
                                SELECT 1
                                FROM route_geometry_versions existing
                                WHERE existing.route_id = :route_id
                                AND existing.direction = :direction
                                AND existing.variant = :variant
                                AND existing.source = :source
                                AND ST_Equals(
                                    existing.geom::geometry,
                                    candidate.geom::geometry
                                )
                            )
                        """),
                        {
                            "route_id": route_id,
                            "direction": direction,
                            "variant": variant,
                            "source": source,
                            "source_reference": " | ".join(filter(None, [
                                route.get("_file"),
                                route.get("source_file"),
                                route.get("source_feature"),
                            ])),
                            "geometry": json.dumps(geometry),
                            "confidence": confidence,
                            "notes": notes,
                        },
                    )

                if activate and source == SOURCE_KML:
                    # Make this route's MAIN KML lines the live ones. Branches, extras
                    # and lines with unknown direction stay saved but inactive, and
                    # other sources for the same route are switched off.
                    # routes.geom is NOT touched.
                    db.execute(
                        text("""
                            UPDATE route_geometry_versions
                            SET is_active = (
                                source = :kml
                                AND variant = 'main'
                                AND direction <> 'unknown'
                            )
                            WHERE route_id = :route_id
                        """),
                        {"kml": SOURCE_KML, "route_id": route_id},
                    )
                    print("    Activated main KML geometry for this route.")

                if result.rowcount > 0:
                    saved.append(f"{route_id} ({direction}, {variant})")
                    print(f"    Candidate saved: {len(geometry['coordinates'])} geometry points")
                    print("    Status: unverified; not published.")
                else:
                    print("    Duplicate candidate skipped.")

            except Exception as error:
                failed.append((route_id, str(error)))
                print(f"    FAILED: {error}")

            time.sleep(0.5)

    print("\n================================")
    print("ROUTE GEOMETRY IMPORT SUMMARY")
    print("================================")

    print("Candidates saved:", saved or "none")

    print("Failed routes:")
    if failed:
        for route_id, error in failed:
            print(f"  {route_id}: {error}")
    else:
        print("  none")

    print("\nExisting routes.geom values were not modified.")
    if activate:
        print("Main KML geometries were set active (is_active = TRUE) for the routes above.")
    else:
        print("No candidate geometry was activated (re-run with --activate to publish).")


if __name__ == "__main__":
    main()