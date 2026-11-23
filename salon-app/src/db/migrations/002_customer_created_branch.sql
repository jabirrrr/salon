-- 002_customer_created_branch.sql — the branch where a customer was added at the desk (bug found by the developer,
-- 2026-11-23): after the F1 privacy fix a BM / receptionist sees only customers with a booking at their branches,
-- so a customer added a moment ago vanished on refresh. Customers added at a branch now stay visible to that branch.
-- NULL = not added at a branch (seed, WhatsApp, owner without a branch); MATCH SIMPLE (default) skips the FK when NULL.

ALTER TABLE customers ADD COLUMN created_branch_id text;
ALTER TABLE customers ADD CONSTRAINT customers_created_branch_fk
  FOREIGN KEY (org_id, created_branch_id) REFERENCES branches (org_id, id) MATCH SIMPLE;
CREATE INDEX idx_customers_created_branch ON customers (org_id, created_branch_id);
