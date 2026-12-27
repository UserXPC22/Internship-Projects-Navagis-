
from sqlalchemy import text
from database import SessionLocal

# Transfer-generation settings
STEP_M = 150.0
BUCKET_M = 700.0
MAX_WALK_M = 250.0


CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS route_transfers (
    id SERIAL PRIMARY KEY,
    route_a VARCHAR(20) NOT NULL,
    frac_a DOUBLE PRECISION NOT NULL,
    route_b VARCHAR(20) NOT NULL,
    frac_b DOUBLE PRECISION NOT NULL,
    walk_m DOUBLE PRECISION NOT NULL
)
"""

CREATE_TRANSFERS_SQL = """
INSERT INTO route_transfers (
    route_a, frac_a, route_b, frac_b, walk_m
)
WITH routes_data AS (
    SELECT
        route_id,
        geom::geometry AS g,
        geom AS geog,
        ST_Length(geom) AS len_m
    FROM routes
    WHERE status = 'active'
      AND geom IS NOT NULL
      AND ST_Length(geom) > 0
),

-- Sample each route at regular intervals
samples AS (
    SELECT
        a.route_id AS a_id,
        a.len_m AS a_len,
        LEAST(1.0, (gs.i * :step) / a.len_m) AS fa,
        ST_LineInterpolatePoint(
            a.g,
            LEAST(1.0, (gs.i * :step) / a.len_m)
        ) AS pt
    FROM routes_data a
    CROSS JOIN LATERAL generate_series(
        0,
        CEIL(a.len_m / :step)::integer
    ) AS gs(i)
),

-- Find other routes within the walking-distance limit
hits AS (
    SELECT
        s.a_id,
        s.fa,
        b.route_id AS b_id,

        FLOOR(
            (s.fa * s.a_len) / :bucket
        ) AS bucket_id,

        ST_LineLocatePoint(b.g, s.pt) AS fb,

        ST_Distance(
            b.geog,
            s.pt::geography
        ) AS distance_m

    FROM samples s
    JOIN routes_data b
      ON b.route_id <> s.a_id

     -- Geography distance is measured in metres.
     -- This replaces the approximate degree-based search.
     AND ST_DWithin(
         b.geog,
         s.pt::geography,
         :max_walk
     )
)

-- Keep the closest candidate in each route-pair bucket
SELECT DISTINCT ON (a_id, b_id, bucket_id)
    a_id,
    fa,
    b_id,
    fb,
    distance_m

FROM hits
WHERE distance_m <= :max_walk

ORDER BY
    a_id,
    b_id,
    bucket_id,
    distance_m
"""


def main():
    with SessionLocal.begin() as db:

        # Create the table if it does not exist
        db.execute(text(CREATE_TABLE_SQL))

        # Index both route columns for faster lookups
        db.execute(text("""
            CREATE INDEX IF NOT EXISTS
            route_transfers_a_idx
            ON route_transfers (route_a)
        """))

        db.execute(text("""
            CREATE INDEX IF NOT EXISTS
            route_transfers_b_idx
            ON route_transfers (route_b)
        """))

        # Rebuild transfers in the same transaction.
        # If insertion fails, the previous data is not committed as deleted.
        db.execute(text("TRUNCATE TABLE route_transfers"))

        db.execute(
            text(CREATE_TRANSFERS_SQL),
            {
                "step": STEP_M,
                "bucket": BUCKET_M,
                "max_walk": MAX_WALK_M,
            }
        )

        transfer_count = db.execute(text("""
            SELECT COUNT(*)
            FROM route_transfers
        """)).scalar_one()

        route_count = db.execute(text("""
            SELECT COUNT(DISTINCT route_id)
            FROM (
                SELECT route_a AS route_id
                FROM route_transfers

                UNION

                SELECT route_b AS route_id
                FROM route_transfers
            ) participating_routes
        """)).scalar_one()

    print("Transfer generation completed.")
    print(f"Transfer candidates saved: {transfer_count}")
    print(f"Routes participating in transfers: {route_count}")


if __name__ == "__main__":
    main()
