-- 010_style_photo_files.sql — PHOTO_STORAGE=db (decision PHO-4): where the online demo keeps style photo bytes, because
-- Vercel has no lasting disk. SAMPLE IMAGES ONLY (PHO-1). The laptop still uses the uploads folder (PHOTO_STORAGE empty).
-- Nothing reads this table except services/photo-storage.js, after the access check in GET /api/photos/:id.
-- Not listed in any API answer. A withdrawn photo's row here is deleted (bytes gone), as the file was before.

CREATE TABLE style_photo_files (
  org_id text NOT NULL REFERENCES orgs (id),
  file_key text NOT NULL CHECK (file_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  data bytea NOT NULL CHECK (octet_length(data) > 0 AND octet_length(data) <= 2097152),
  PRIMARY KEY (org_id, file_key)
);
