-- 004_whatsapp.sql — the real WhatsApp door (decision WA-1, Meta Cloud API test number).
-- Store the minimum: no tokens, no secrets, no raw inbound text. Every row carries org_id.

-- Which Meta phone_number_id belongs to which salon. Set with `node src/db/link-whatsapp.js <org_id>`
-- (reads META_PHONE_NUMBER_ID from .env), never from a message body.
ALTER TABLE orgs ADD COLUMN whatsapp_phone_number_id text UNIQUE;

-- Where each sender is in the chat (W-xx state). In the database, not in memory: the server may be serverless.
-- Only allow-listed senders ever get a row (WHATSAPP_ALLOWED_SENDERS).
CREATE TABLE whatsapp_sessions (
  org_id text NOT NULL REFERENCES orgs(id),
  sender_e164 text NOT NULL CHECK (sender_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  state text NOT NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, sender_e164)
);

-- Message log: 'in' rows hold only Meta's message id (idempotency, audit S2); 'out' rows hold our own reply text.
CREATE TABLE whatsapp_messages (
  id bigserial PRIMARY KEY,
  org_id text NOT NULL REFERENCES orgs(id),
  direction text NOT NULL CHECK (direction IN ('in', 'out')),
  wamid text,
  kind text,
  customer_id text,
  body text CHECK (length(body) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (direction = 'out' OR wamid IS NOT NULL),
  FOREIGN KEY (org_id, customer_id) REFERENCES customers (org_id, id)
);
-- A Meta message id is handled once per salon: the second insert does nothing.
CREATE UNIQUE INDEX whatsapp_messages_in_once ON whatsapp_messages (org_id, wamid) WHERE direction = 'in';
CREATE INDEX whatsapp_messages_org_time ON whatsapp_messages (org_id, created_at);
