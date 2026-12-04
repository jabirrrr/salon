-- 018_general_manager.sql — a General manager runs several branches (typically 4–6 of up to 30) like the owner does,
-- but only for those branches (developer decision 2026-12-04). Branches come from branch_access, as for every
-- non-owner role. Only the owner creates or edits a General manager.
DO $$
DECLARE c text;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint
            WHERE conrelid = 'memberships'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE memberships DROP CONSTRAINT %I', c);
  END LOOP;
END $$;
ALTER TABLE memberships ADD CONSTRAINT memberships_role_check
  CHECK (role IN ('owner', 'general_manager', 'branch_manager', 'receptionist', 'stylist'));
