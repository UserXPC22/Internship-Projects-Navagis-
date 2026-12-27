

CREATE TABLE IF NOT EXISTS trip_history (
  history_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  route_code      TEXT NOT NULL,
  route_name      TEXT,
  start_name      TEXT NOT NULL,
  start_lat       DOUBLE PRECISION NOT NULL,
  start_lng       DOUBLE PRECISION NOT NULL,
  dest_name       TEXT NOT NULL,
  dest_lat        DOUBLE PRECISION NOT NULL,
  dest_lng        DOUBLE PRECISION NOT NULL,
  km              NUMERIC(6,1),
  fare            NUMERIC(8,2),
  planned_minutes INTEGER,
  actual_minutes  INTEGER,
  started_at      TIMESTAMPTZ NOT NULL,
  ended_at        TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  
  UNIQUE (user_id, started_at)
);
CREATE INDEX IF NOT EXISTS trip_history_user_time ON trip_history (user_id, ended_at DESC);