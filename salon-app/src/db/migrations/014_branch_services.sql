-- BM-2 (2026-11-27, Razeen's idea as reported by the developer): a branch manager runs their own branch like the owner.
-- Services stay salon-wide by default; two additions make "services for my branch" possible:
--   services.branch_id   NULL = every branch (salon-wide, owner only); set = this branch only (its manager may edit it)
--   branch_services_off  a salon-wide service that is not offered at one branch (that branch's manager may switch it)
ALTER TABLE services ADD COLUMN branch_id text;
ALTER TABLE services ADD CONSTRAINT services_branch_fk FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id);

CREATE TABLE branch_services_off (
  org_id text NOT NULL,
  branch_id text NOT NULL,
  service_id text NOT NULL,
  PRIMARY KEY (org_id, branch_id, service_id),
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id),
  FOREIGN KEY (org_id, service_id) REFERENCES services (org_id, id)
);
