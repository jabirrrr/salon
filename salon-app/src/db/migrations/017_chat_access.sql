-- 017_chat_access.sql — the owner decides, per person, who may use WhatsApp chats (developer decision 2026-12-01).
-- Branch managers and receptionists only (the owner always may; stylists never). New people start off;
-- everyone who has the role today keeps access, so nothing changes until the owner switches someone off.
ALTER TABLE memberships ADD COLUMN chat_access boolean NOT NULL DEFAULT false;
UPDATE memberships SET chat_access = true WHERE role IN ('branch_manager', 'receptionist');
