-- 016_branch_map.sql — nearest branch by map (developer decision 2026-12-01).
-- Each branch gets a map point (latitude, longitude) and the range in km it serves. The WhatsApp chat measures the
-- straight-line distance from the customer's location pin or typed address. Customer locations are never stored.
ALTER TABLE branches ADD COLUMN lat double precision CHECK (lat BETWEEN -90 AND 90);
ALTER TABLE branches ADD COLUMN lng double precision CHECK (lng BETWEEN -180 AND 180);
ALTER TABLE branches ADD COLUMN range_km numeric(4,1) NOT NULL DEFAULT 5 CHECK (range_km BETWEEN 0.5 AND 50);
ALTER TABLE branches ADD CONSTRAINT branches_point_both CHECK ((lat IS NULL) = (lng IS NULL));
