-- 013_staff_services.sql — which services a stylist can do (decision SWAP-1). NO rows for a stylist = they can do every
-- service (so nothing changes until the owner ticks a list). With rows: only those services. Checked by the one
-- booking rule function, so the desk, WhatsApp, the free-slot search, moves and stylist swaps all follow it.
CREATE TABLE staff_services (
  org_id text NOT NULL,
  staff_id text NOT NULL,
  service_id text NOT NULL,
  PRIMARY KEY (org_id, staff_id, service_id),
  FOREIGN KEY (org_id, staff_id) REFERENCES staff (org_id, id),
  FOREIGN KEY (org_id, service_id) REFERENCES services (org_id, id)
);
