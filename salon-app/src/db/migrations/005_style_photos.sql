-- 005_style_photos.sql — stylist photos of the finished style (decision PHO-1: demo version, SAMPLE IMAGES ONLY;
-- Razeen must confirm before any real use). The image bytes live outside the database (services/photo-storage.js);
-- this table is the metadata. Withdrawn = file deleted, row kept with withdrawn_at. No seed photos.

CREATE TABLE style_photos (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL,
  branch_id text NOT NULL,
  appointment_id text NOT NULL,
  customer_id text NOT NULL,
  staff_id text NOT NULL,
  file_key text NOT NULL UNIQUE CHECK (file_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  mime text NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
  bytes int NOT NULL CHECK (bytes > 0 AND bytes <= 2097152),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id),
  FOREIGN KEY (org_id, appointment_id) REFERENCES appointments (org_id, id),
  FOREIGN KEY (org_id, customer_id) REFERENCES customers (org_id, id),
  FOREIGN KEY (org_id, staff_id) REFERENCES staff (org_id, id),
  FOREIGN KEY (org_id, created_by) REFERENCES memberships (org_id, id)
);
CREATE INDEX idx_style_photos_branch ON style_photos (org_id, branch_id, created_at);
CREATE INDEX idx_style_photos_appointment ON style_photos (org_id, appointment_id) WHERE withdrawn_at IS NULL;
