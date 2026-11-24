-- 007_owner_edits.sql — owner edits services (SVC-1) and staff (STF-1) (developer 2026-11-24; Razeen to confirm).
-- Nothing is deleted: a service or a person is switched off (active = false). Bookings keep their own times and price.
-- Every change made through these screens is written to admin_changes (who, when, which field, old -> new).
-- No secrets are ever written here (no passwords, no hashes, no session data).

-- One name per salon, ignoring upper/lower case ("Haircut" = "haircut"); the old exact-name UNIQUE stays too.
CREATE UNIQUE INDEX services_org_lower_name ON services (org_id, lower(name));

CREATE TABLE admin_changes (
  id bigserial PRIMARY KEY,
  org_id text NOT NULL,
  actor_membership_id text NOT NULL,
  entity text NOT NULL CHECK (entity IN ('service', 'staff')),
  entity_id text NOT NULL,
  field text NOT NULL,
  old_value jsonb,
  new_value jsonb,
  at timestamptz NOT NULL,
  FOREIGN KEY (org_id, actor_membership_id) REFERENCES memberships (org_id, id)
);
CREATE INDEX idx_admin_changes ON admin_changes (org_id, entity, entity_id, at);
