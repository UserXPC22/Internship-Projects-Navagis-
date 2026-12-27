import json
import math
import re
from pathlib import Path

HERE = Path(__file__).parent

KML_FOLDER = HERE / "route_data" / "kml_downloads"
DRAFT_FILE = HERE / "route_data" / "routes_draft.json"
OUTPUT_FILE = HERE / "route_data" / "routes_from_kml.json"

# Max combined endpoint gap (meters) for two lines to count as a reverse pair
PAIR_TOLERANCE_M = 400

# Max gap (meters) between one segment's end and the next segment's start
# for segments to be treated as one chained loop (e.g. 10f)
CHAIN_TOLERANCE_M = 300


# ---------------------------------------------------------------------------
# Route IDs and draft lookup
# ---------------------------------------------------------------------------

def get_route_id(filename):
    """
    Preserve separate even/odd route variants.
    """
    stem = Path(filename).stem.strip().upper()

    if stem.endswith("EVEN"):
        return stem[:-4] + "-EVEN"

    if stem.endswith("ODD"):
        return stem[:-3] + "-ODD"

    match = re.match(r"^[A-Z]*-?\d+[A-Z]?", stem)

    if not match:
        raise ValueError(
            f"Cannot identify route ID from filename: {filename}"
        )

    return match.group(0)


def normalize_id(route_id):
    """
    '01C' -> '1C', 'MI-02B' -> 'MI-2B', '20A-EVEN' -> '20A-EVEN'
    so drafts written as '1C' still match files named '01c.json'.
    """
    return re.sub(r"^([A-Z]*-?)0+(\d)", r"\1\2", str(route_id).strip().upper())


def load_draft_routes():
    if not DRAFT_FILE.exists():
        return {}

    data = json.loads(DRAFT_FILE.read_text(encoding="utf-8"))

    if isinstance(data, dict):
        data = [data]

    return {
        normalize_id(route["route_id"]): route
        for route in data
        if route.get("route_id")
    }


def find_draft(draft_routes, route_id):
    """Try exact ID, then the ID without the -EVEN / -ODD suffix."""
    key = normalize_id(route_id)

    if key in draft_routes:
        return draft_routes[key]

    base = re.sub(r"-(EVEN|ODD)$", "", key)
    return draft_routes.get(base, {})


# ---------------------------------------------------------------------------
# Feature helpers
# ---------------------------------------------------------------------------

def get_feature_name(properties):
    name = properties.get("name", "")

    if isinstance(name, dict):
        name = name.get("value", "")

    return str(name).strip()


def distance_m(a, b):
    """Haversine distance in meters between two GeoJSON [lng, lat] points."""
    lng1, lat1 = a[0], a[1]
    lng2, lat2 = b[0], b[1]
    r = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lng2 - lng1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def endpoints(feature):
    coords = feature["geometry"]["coordinates"]
    return coords[0], coords[-1]


def find_pair_candidates(features):
    """
    Return [(gap, i, j)] for every two lines that look like reverses:
    A's start is near B's end and A's end is near B's start.
    """
    ends = [endpoints(f) for f in features]
    candidates = []

    for i in range(len(features)):
        for j in range(i + 1, len(features)):
            gap = (
                distance_m(ends[i][0], ends[j][1])
                + distance_m(ends[i][1], ends[j][0])
            )
            if gap <= PAIR_TOLERANCE_M:
                candidates.append((gap, i, j))

    return sorted(candidates)


# ---------------------------------------------------------------------------
# Loop merging (routes split into chained segments, like 10f)
# ---------------------------------------------------------------------------

def try_merge_loop(features):
    """
    If there are 3+ lines, none of them are reverse pairs, and each line
    ends where the next one starts, merge them into one loop line.
    Returns a merged feature, or None if this doesn't look like a loop.
    """
    if len(features) < 3:
        return None

    if find_pair_candidates(features):
        return None

    for a, b in zip(features, features[1:]):
        if distance_m(endpoints(a)[1], endpoints(b)[0]) > CHAIN_TOLERANCE_M:
            return None

    merged_coords = []

    for feature in features:
        coords = feature["geometry"]["coordinates"]

        # Skip the first point of later segments if it duplicates the join
        if merged_coords and distance_m(merged_coords[-1], coords[0]) < 5:
            coords = coords[1:]

        merged_coords.extend(coords)

    names = [get_feature_name(f.get("properties", {})) for f in features]

    return {
        "type": "Feature",
        "geometry": {"type": "LineString", "coordinates": merged_coords},
        "properties": {"name": " + ".join(n for n in names if n)},
    }


# ---------------------------------------------------------------------------
# Direction + variant detection
# ---------------------------------------------------------------------------

def identify_directions(features):
    """
    Pair lines as outbound/inbound using endpoints, not names.

    Returns (directions, variants), one entry per feature.

    direction: outbound | inbound | unknown
    variant:   main     = the primary reverse pair (the one with most points)
               branchN  = any additional reverse pair (e.g. a side branch)
               extra    = a line that could not be paired (shortcuts, re-routes)
    """
    n = len(features)
    directions = ["unknown"] * n
    variants = ["extra"] * n

    used = set()
    pairs = []

    for gap, i, j in find_pair_candidates(features):
        if i in used or j in used:
            continue

        directions[i] = "outbound"
        directions[j] = "inbound"
        pairs.append((i, j))
        used.update({i, j})

    # Biggest pair (by total points) is the main route, the rest are branches
    def pair_size(pair):
        return sum(len(features[k]["geometry"]["coordinates"]) for k in pair)

    ranked = sorted(pairs, key=pair_size, reverse=True)

    for rank, (i, j) in enumerate(ranked):
        label = "main" if rank == 0 else f"branch{rank}"
        variants[i] = label
        variants[j] = label

    # Fallback: exactly two lines that didn't pair by geometry
    if n == 2 and not pairs:
        directions = ["outbound", "inbound"]
        variants = ["main", "main"]
        print(
            "    WARNING: endpoints don't match; assuming first=outbound, "
            "second=inbound. Check this route."
        )

    for i, d in enumerate(directions):
        if d == "unknown":
            print(
                f"    NOTE: line {i} has no reverse pair, "
                f"marked as variant 'extra'."
            )

    return directions, variants


# ---------------------------------------------------------------------------
# GeoJSON handling
# ---------------------------------------------------------------------------

def extract_lines(data):
    """Extract LineString features from GeoJSON."""
    if data.get("type") == "FeatureCollection":
        features = data.get("features", [])

    elif data.get("type") == "Feature":
        features = [data]

    else:
        raise ValueError(
            "Unsupported JSON structure. Expected GeoJSON "
            "FeatureCollection or Feature."
        )

    lines = []

    for feature in features:
        geometry = feature.get("geometry") or {}

        if geometry.get("type") != "LineString":
            continue

        coords = geometry.get("coordinates", [])

        if len(coords) < 2:
            print("    Skipping LineString with fewer than 2 points.")
            continue

        lines.append(feature)

    return lines


def convert_coordinates(coordinates):
    """
    GeoJSON: [longitude, latitude]
    load_routes.py: [latitude, longitude]
    """
    converted = []

    for point in coordinates:
        if not isinstance(point, (list, tuple)) or len(point) < 2:
            raise ValueError(f"Invalid coordinate: {point}")

        lng = float(point[0])
        lat = float(point[1])

        if not (-180 <= lng <= 180 and -90 <= lat <= 90):
            raise ValueError(f"Coordinate out of range: {point}")

        converted.append([lat, lng])

    if len(converted) < 2:
        raise ValueError("LineString has fewer than 2 valid coordinates.")

    return converted


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    KML_FOLDER.mkdir(parents=True, exist_ok=True)

    files = sorted(KML_FOLDER.glob("*.json"))

    if not files:
        print(f"No JSON files found in {KML_FOLDER}")
        return

    draft_routes = load_draft_routes()

    all_routes = []
    failed = []
    total_features = 0
    unmatched_drafts = []

    print("=" * 55)
    print("JEEPGO GOOGLE MAPS JSON PARSER")
    print("=" * 55)

    for file_path in files:
        print(f"\nProcessing: {file_path.name}")

        try:
            route_id = get_route_id(file_path.name)

            data = json.loads(file_path.read_text(encoding="utf-8"))
            features = extract_lines(data)

            if not features:
                print("    No usable LineString features found.")
                continue

            # Loop routes split into chained segments (e.g. 10f)
            merged = try_merge_loop(features)

            if merged:
                print(
                    f"    Merged {len(features)} chained segments "
                    f"into one loop line."
                )
                features = [merged]
                directions = ["loop"]
                variants = ["main"]
            else:
                directions, variants = identify_directions(features)

            draft = find_draft(draft_routes, route_id)

            if not draft:
                unmatched_drafts.append(route_id)

            route_name = draft.get("route_name", route_id)

            extracted = 0

            for index, feature in enumerate(features):
                properties = feature.get("properties", {})
                feature_name = get_feature_name(properties)

                coordinates = convert_coordinates(
                    feature["geometry"]["coordinates"]
                )

                entry = {
                    "route_id": route_id,
                    "route_name": route_name,
                    "direction": directions[index],
                    "variant": variants[index],
                    "line": coordinates,
                    "source_file": file_path.name,
                    "source_feature": feature_name,
                    "base_fare": draft.get("base_fare", 13),
                    "per_km_rate": draft.get("per_km_rate", 1.8),
                }

                all_routes.append(entry)
                extracted += 1

                print(
                    f"    {feature_name or 'Unnamed feature'}"
                    f" | {directions[index]}"
                    f" | {variants[index]}"
                    f" | {len(coordinates)} points"
                )

            total_features += extracted

            print(f"    Extracted: {extracted} LineString(s)")

        except Exception as error:
            failed.append((file_path.name, str(error)))
            print(f"    FAILED: {error}")

    OUTPUT_FILE.write_text(
        json.dumps(all_routes, indent=2, ensure_ascii=False),
        encoding="utf-8"
    )

    # Verify that every route's main variant has what it needs
    print("\n" + "=" * 55)
    print("DIRECTION CHECK (main variant only)")
    print("=" * 55)

    by_route = {}
    for r in all_routes:
        if r["variant"] == "main":
            by_route.setdefault(r["route_id"], []).append(r["direction"])

    needs_check = []
    for rid, dirs in sorted(by_route.items()):
        if sorted(dirs) != ["inbound", "outbound"] and dirs != ["loop"]:
            needs_check.append((rid, dirs))

    if needs_check:
        for rid, dirs in needs_check:
            print(f"  CHECK: {rid} -> {dirs}")
    else:
        print("  All main routes have outbound + inbound (or are loops).")

    print("\n" + "=" * 55)
    print("PARSER SUMMARY")
    print("=" * 55)

    print("Files found:", len(files))
    print("LineStrings extracted:", total_features)
    print("Route entries generated:", len(all_routes))
    print("Failed files:", len(failed))
    print("Output:", OUTPUT_FILE)

    if unmatched_drafts:
        print(
            f"\nNo draft match for {len(unmatched_drafts)} route(s) "
            f"(route_name falls back to route_id):"
        )
        print("  " + ", ".join(unmatched_drafts))

    if failed:
        print("\nFiles needing attention:")
        for filename, error in failed:
            print(f"  {filename}: {error}")

    print("\nOriginal JSON files were not modified.")
    print("No database changes were made.")


if __name__ == "__main__":
    main()