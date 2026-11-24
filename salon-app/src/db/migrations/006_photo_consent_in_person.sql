-- 006_photo_consent_in_person.sql — PHO-1 change "in-person consent" (developer, 2026-11-24; Razeen to confirm in writing).
-- A stylist may record that the customer agreed IN PERSON when uploading the first style photo
-- (POST /api/appointments/:id/photos?consent=in_person). We keep who recorded it and when.
-- Existing consent (photo_consent = true from the seed or the desk) keeps working: these columns stay NULL for it.

ALTER TABLE customers
  ADD COLUMN photo_consent_at timestamptz,
  ADD COLUMN photo_consent_by text,                       -- membership id of the stylist who recorded it
  ADD COLUMN photo_consent_via text CHECK (photo_consent_via IN ('in_person')),
  ADD FOREIGN KEY (org_id, photo_consent_by) REFERENCES memberships (org_id, id),
  ADD CHECK (photo_consent_via IS NULL OR (photo_consent AND photo_consent_at IS NOT NULL AND photo_consent_by IS NOT NULL));
