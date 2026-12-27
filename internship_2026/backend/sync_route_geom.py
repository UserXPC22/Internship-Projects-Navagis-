"""
sync_route_geom.py - copies the active KML geometry from route_geometry_versions
into routes.geom, which is what the backend / frontend actually read.

The backend treats each route as ONE LineString, so when a route has several
KML lines (outbound / inbound / fragments) the LONGEST one is used. The others
stay in route_geometry_versions.

Usage:
    python sync_route_geom.py                    # PREVIEW only, writes nothing
    python sync_route_geom.py 02B 13C            # preview just these routes
    python sync_route_geom.py 02B 13C --apply    # write routes.geom
    python sync_route_geom.py --apply --publish  # also set status = 'active'

Safety: before overwriting, the old routes.geom is saved as a row in
route_geometry_versions (source = 'previous_routes_geom', inactive), so it can
be restored.

AFTER --apply:  python build_transfer.py   then restart the backend
(route_transfers and the planner's in-memory graph depend on routes.geom).
"""
import sys

from sqlalchemy import text
from database import SessionLocal

SOURCE_KML = "google_mymaps_kml_candidate"
BACKUP_SOURCE = "previous_routes_geom"

PICK_SQL = """
SELECT g.route_id, g.geometry_id, g.direction,
       ST_Length(g.geom) / 1000.0 AS km,
       ST_NPoints(g.geom::geometry) AS pts,
       COUNT(*) OVER (PARTITION BY g.route_id) AS n_lines,
       r.status,
       ST_Length(r.geom) / 1000.0 AS old_km
FROM route_geometry_versions g
JOIN routes r ON r.route_id = g.route_id
WHERE g.is_active AND g.source = :src
ORDER BY g.route_id, ST_Length(g.geom) DESC
"""

BACKUP_SQL = """
INSERT INTO route_geometry_versions (
    route_id, direction, source, source_reference, geom,
    verification_status, is_active, notes
)
SELECT r.route_id, 'unknown', :backup, 'backup before KML sync', r.geom,
       'unverified', FALSE, 'routes.geom as it was before sync_route_geom.py'
FROM routes r
WHERE r.route_id = :rid AND r.geom IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM route_geometry_versions b
      WHERE b.route_id = r.route_id AND b.source = :backup
        AND ST_Equals(b.geom::geometry, r.geom::geometry)
  )
"""

UPDATE_SQL = """
UPDATE routes
SET geom = (SELECT geom FROM route_geometry_versions WHERE geometry_id = :gid)
WHERE route_id = :rid
"""


def main():
    args = sys.argv[1:]
    apply_changes = "--apply" in args
    publish = "--publish" in args
    wanted = {a.upper() for a in args if not a.startswith("-")}

    with SessionLocal.begin() as db:
        rows = db.execute(text(PICK_SQL), {"src": SOURCE_KML}).mappings().all()

        # first row per route = longest line
        chosen = {}
        for r in rows:
            chosen.setdefault(r["route_id"], r)
        if wanted:
            chosen = {k: v for k, v in chosen.items() if k.upper() in wanted}

        if not chosen:
            print("No active KML geometry found. Run load_routes.py "
                  "--kml-only --activate first.")
            return

        print(f"{'route':<10}{'status':<9}{'old km':>8}{'new km':>8}"
              f"{'lines':>7}  picked")
        for rid, r in chosen.items():
            old = f"{r['old_km']:.1f}" if r["old_km"] is not None else "-"
            flag = ""
            if r["old_km"] and not (0.5 < r["km"] / r["old_km"] < 2):
                flag = "  <-- length differs a lot, check on map"
            print(f"{rid:<10}{r['status']:<9}{old:>8}{r['km']:>8.1f}"
                  f"{r['n_lines']:>7}  {r['direction']} ({r['pts']} pts){flag}")

        if not apply_changes:
            print("\nPREVIEW ONLY. Re-run with --apply to write routes.geom.")
            return

        for rid, r in chosen.items():
            db.execute(text(BACKUP_SQL), {"rid": rid, "backup": BACKUP_SOURCE})
            db.execute(text(UPDATE_SQL), {"rid": rid, "gid": r["geometry_id"]})
            if publish and r["status"] != "active":
                db.execute(text("UPDATE routes SET status = 'active' "
                                "WHERE route_id = :rid"), {"rid": rid})

    print(f"\nUpdated routes.geom for {len(chosen)} route(s)"
          f"{' and set them active' if publish else ''}.")
    print("Next: python build_transfer.py   then restart the backend.")


if __name__ == "__main__":
    main()