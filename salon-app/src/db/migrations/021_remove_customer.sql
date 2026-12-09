-- 021_remove_customer.sql — remove a customer's personal details on request (developer 2026-12-09, go-live
-- checklist step 1; the privacy notice promises "to see or delete your details, tell us at the desk").
-- The customer row stays (past visits and payments keep counting) but loses its name, phone, notes and choices:
-- the phone becomes NULL, which only a removed customer may have. Who removed it and why goes to admin_changes.
ALTER TABLE customers ALTER COLUMN phone_e164 DROP NOT NULL;
ALTER TABLE customers ADD COLUMN removed_at timestamptz;
ALTER TABLE customers ADD COLUMN removed_by text;
ALTER TABLE customers ADD CONSTRAINT customers_removed_by_fk FOREIGN KEY (org_id, removed_by) REFERENCES memberships (org_id, id);
ALTER TABLE customers ADD CONSTRAINT customers_phone_unless_removed CHECK (phone_e164 IS NOT NULL OR removed_at IS NOT NULL);

ALTER TABLE admin_changes DROP CONSTRAINT admin_changes_entity_check;
ALTER TABLE admin_changes ADD CONSTRAINT admin_changes_entity_check CHECK (entity IN ('service', 'staff', 'branch', 'customer'));   -- 009 added 'branch'
