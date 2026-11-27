-- 011_whatsapp_flow_v2.sql — shorter, branch-aware WhatsApp booking (developer decision 2026-11-27).
-- name -> gender (asked once) -> area -> nearest branch -> service -> times at that branch -> summary -> confirm.

-- Which services the customer wants to see, asked once on WhatsApp. Used ONLY to filter the service list.
ALTER TABLE customers ADD COLUMN gender text CHECK (gender IS NULL OR gender IN ('men', 'women', 'all'));

-- Who a service is for: 'all' is always shown; 'men' only to men/all; 'women' only to women/all.
ALTER TABLE services ADD COLUMN audience text NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'men', 'women'));

-- The areas (neighbourhoods) each branch serves. The customer's typed area is matched against these in the chat
-- and never stored. The owner edits them on the Hours & closures page.
CREATE TABLE branch_areas (
  id bigserial PRIMARY KEY,
  org_id text NOT NULL REFERENCES orgs(id),
  branch_id text NOT NULL,
  area text NOT NULL CHECK (length(btrim(area)) BETWEEN 2 AND 40 AND area = btrim(area)),
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id)
);
CREATE UNIQUE INDEX branch_areas_once ON branch_areas (org_id, branch_id, lower(area));
CREATE INDEX branch_areas_org ON branch_areas (org_id);
