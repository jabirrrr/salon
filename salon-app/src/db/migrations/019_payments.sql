-- 019 (developer 2026-12-07, decision PAY-1): customers pay the salon after the visit.
-- PRD §4 kept payments out of the MVP: this needs Razeen's written OK before any REAL money moves. Until then
-- only Razorpay TEST keys are accepted (a live key needs PAYMENTS_LIVE=yes, src/config.js).
--
-- One row per attempt at one booking:
--   method 'online' = a Razorpay Payment Link (the customer pays on Razorpay's page: UPI, card, netbanking);
--   method 'cash' / 'card' / 'upi' = the desk marks money taken outside the app (card machine, the salon's own UPI QR).
-- Never stored: card or UPI details, the payer's name, phone or email. Only Razorpay's ids, the amount, the
-- method word Razorpay reports ('upi', 'card' …) and times.
CREATE TABLE payments (
  id bigserial PRIMARY KEY,
  org_id text NOT NULL,
  appointment_id text NOT NULL,
  branch_id text NOT NULL,
  amount numeric(10, 2) NOT NULL CHECK (amount >= 1 AND amount <= 100000),
  method text NOT NULL CHECK (method IN ('online', 'cash', 'card', 'upi')),
  status text NOT NULL CHECK (status IN ('pending', 'paid', 'cancelled', 'expired', 'undone')),
  provider_link_id text UNIQUE,                 -- plink_… (online only)
  link_url text,                                -- Razorpay's short link (online only)
  provider_payment_id text,                     -- pay_… once paid online
  provider_method text,                         -- 'upi', 'card', 'netbanking' … as Razorpay reports it
  created_by text NOT NULL,                     -- the desk person who made the link or marked the payment
  created_at timestamptz NOT NULL,
  paid_at timestamptz,
  sent_on_whatsapp_at timestamptz,
  ended_at timestamptz,                         -- cancelled / expired / undone
  undone_by text,
  undo_reason text CHECK (undo_reason IS NULL OR length(undo_reason) BETWEEN 3 AND 200),
  FOREIGN KEY (org_id, appointment_id) REFERENCES appointments (org_id, id),
  FOREIGN KEY (org_id, created_by) REFERENCES memberships (org_id, id),
  FOREIGN KEY (org_id, undone_by) REFERENCES memberships (org_id, id),
  CHECK (status <> 'paid' OR paid_at IS NOT NULL),
  CHECK (method <> 'online' OR status <> 'paid' OR provider_link_id IS NOT NULL)
);
-- a booking is paid at most once, and has at most one open link
CREATE UNIQUE INDEX one_paid_per_booking ON payments (org_id, appointment_id) WHERE status = 'paid';
CREATE UNIQUE INDEX one_open_link_per_booking ON payments (org_id, appointment_id) WHERE status = 'pending';
CREATE INDEX idx_payments_paid ON payments (org_id, branch_id, paid_at) WHERE status = 'paid';

-- Razorpay webhook events already handled (x-razorpay-event-id): the same event twice counts once.
CREATE TABLE payment_webhook_events (
  event_id text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
