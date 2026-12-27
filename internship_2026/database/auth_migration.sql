
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;


CREATE TABLE IF NOT EXISTS saved_trips (
    trip_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    label      VARCHAR(100) NOT NULL,
    start_name VARCHAR(200) NOT NULL,
    start_lat  DOUBLE PRECISION NOT NULL,
    start_lng  DOUBLE PRECISION NOT NULL,
    dest_name  VARCHAR(200) NOT NULL,
    dest_lat   DOUBLE PRECISION NOT NULL,
    dest_lng   DOUBLE PRECISION NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (user_id, start_lat, start_lng, dest_lat, dest_lng)  
);