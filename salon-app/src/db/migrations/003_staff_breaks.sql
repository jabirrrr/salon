-- 003_staff_breaks.sql — stylist breaks (decision BRK-1, developer 2026-11-23; Razeen to confirm).
-- A break is a time block picked in advance by the stylist, inside their shift. While a break is active the stylist
-- can't be booked (STAFF_ON_BREAK in checkBooking); existing bookings are never changed by a break.
-- Withdrawn, never deleted. No seed breaks.

CREATE TABLE staff_breaks (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL,
  staff_id text NOT NULL,
  branch_id text NOT NULL,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  CHECK (end_at > start_at),
  FOREIGN KEY (org_id, staff_id) REFERENCES staff (org_id, id),
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id),
  FOREIGN KEY (org_id, created_by) REFERENCES memberships (org_id, id)
);
-- One stylist can't have two active breaks at the same time (across all branches).
ALTER TABLE staff_breaks ADD CONSTRAINT no_break_overlap
  EXCLUDE USING gist (staff_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
  WHERE (withdrawn_at IS NULL);
CREATE INDEX idx_staff_breaks_day ON staff_breaks (org_id, branch_id, start_at);
