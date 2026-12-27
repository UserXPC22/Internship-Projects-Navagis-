
TRUNCATE TABLE user_bookmarks, route_landmarks, landmarks, routes, users RESTART IDENTITY CASCADE;

INSERT INTO routes (route_id, route_name, first_trip_time, last_trip_time, base_fare, per_km_rate, status) VALUES
('04L', 'Lahug - Ayala - SM City', '05:00:00', '22:00:00', 13.00, 2.20, 'active'),
('13C', 'Talamban - Banilad - Colon', '05:00:00', '23:00:00', 13.00, 2.20, 'active'),
('01K', 'UrGello - Parkmall via SM', '05:30:00', '21:30:00', 13.00, 2.20, 'active'),
('62B', 'Pit-os - Lahug - Colon', '05:00:00', '22:30:00', 13.00, 2.20, 'active'),
('62C', 'Pit-os - Carbon via Lahug', '05:00:00', '22:00:00', 13.00, 2.20, 'active');


INSERT INTO landmarks (landmark_id, landmark_name, category, location, is_popular) VALUES
('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'USC Talamban Campus', 'university', ST_SetSRID(ST_MakePoint(123.913833, 10.351833), 4326), true),
('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', 'Cebu IT Park Terminal', 'terminal', ST_SetSRID(ST_MakePoint(123.9063, 10.3292), 4326), true),
('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', 'Ayala Center Cebu Terminal', 'terminal', ST_SetSRID(ST_MakePoint(123.9050, 10.3181), 4326), true),
('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44', 'Colon Street (Metro Colon)', 'landmark', ST_SetSRID(ST_MakePoint(123.8988, 10.2965), 4326), true),
('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a55', 'SM City Cebu Terminal', 'terminal', ST_SetSRID(ST_MakePoint(123.9180, 10.3117), 4326), true),
('f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a77', 'Pit-os Terminal', 'terminal', ST_SetSRID(ST_MakePoint(123.9285, 10.3712), 4326), true);


INSERT INTO route_landmarks (route_id, landmark_id, stop_order, distance_from_origin) VALUES

('13C', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 1, 0.00), 
('13C', 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', 2, 3.50), 
('13C', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', 3, 5.20), 
('13C', 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44', 4, 8.10), 


('04L', 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', 1, 0.00), 
('04L', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', 2, 1.80), 
('04L', 'e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a55', 3, 4.30), 


('62B', 'f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a77', 1, 0.00), 
('62B', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 2, 2.10), 
('62B', 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44', 3, 10.50); 


INSERT INTO users (user_id, email, full_name, discount_type) VALUES
('f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a66', 'student@usc.edu.ph', 'Juan Dela Cruz', 'student');

INSERT INTO user_bookmarks (user_id, origin_stop_id, dest_stop_id, label) VALUES
('f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a66', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', 'Daily School Commute');