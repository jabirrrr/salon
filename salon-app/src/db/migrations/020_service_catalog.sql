-- 020 (developer 2026-12-07): a fuller service list with combo packages (sample test data loaded by
-- src/db/seed-catalog.js, never by the base seed).
-- 1. Services get an optional category ("Haircuts", "Face care", "Combos" …) and a short description.
-- 2. A combo is an ordinary service (one booking, one stylist, its own total time and combo price), and this table says
--    which services it includes. Items that share a choice_group are alternatives: "Beard Design or Classic Shave".
--    Booking rules are unchanged: the combo row is what gets booked.
ALTER TABLE services ADD COLUMN category text CHECK (category IS NULL OR length(category) BETWEEN 1 AND 40);
ALTER TABLE services ADD COLUMN description text CHECK (description IS NULL OR length(description) <= 300);

CREATE TABLE service_combo_items (
  org_id text NOT NULL,
  combo_id text NOT NULL,
  item_id text NOT NULL,
  choice_group smallint NOT NULL CHECK (choice_group BETWEEN 1 AND 20),   -- same number = "one of these"
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 50),           -- the order shown
  PRIMARY KEY (org_id, combo_id, item_id),
  FOREIGN KEY (org_id, combo_id) REFERENCES services (org_id, id),
  FOREIGN KEY (org_id, item_id) REFERENCES services (org_id, id),
  CHECK (combo_id <> item_id)
);
