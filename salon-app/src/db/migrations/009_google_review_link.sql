-- 009_google_review_link.sql — each branch's Google review link (decision D13-G, developer 2026-11-26).
-- After a visit the customer gets ONE WhatsApp thank-you with this link, the same for everyone (no star rating
-- first, so no "review gating"). Empty = thank-you only. Only https Google addresses (checked in the API too).
ALTER TABLE branches ADD COLUMN google_review_url text
  CHECK (google_review_url IS NULL OR (google_review_url ~ '^https://' AND length(google_review_url) <= 300));

-- The owner's change trail now also covers branch settings (who changed the link, when, old -> new).
ALTER TABLE admin_changes DROP CONSTRAINT IF EXISTS admin_changes_entity_check;
ALTER TABLE admin_changes ADD CONSTRAINT admin_changes_entity_check CHECK (entity IN ('service', 'staff', 'branch'));
