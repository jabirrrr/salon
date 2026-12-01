-- 015_whatsapp_takeover.sql — staff can read WhatsApp chats and take over from the bot (developer decision 2026-12-01).
-- Changes 004's "no raw inbound text": a customer's message text is now kept, and erased after 30 days
-- (whatsapp_messages.body set to NULL). Razeen to confirm; the privacy notice must say so before real customers.

-- One row per WhatsApp chat (salon + customer's number). Only allow-listed senders ever get a row (APP-15).
-- The id goes in URLs, never the phone number.
CREATE TABLE whatsapp_chats (
  id bigserial PRIMARY KEY,
  org_id text NOT NULL REFERENCES orgs(id),
  sender_e164 text NOT NULL CHECK (sender_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  customer_id text,
  branch_id text,                                 -- the branch the customer last chose in the chat (null = not yet)
  last_in_at timestamptz,                         -- the customer's last message (WhatsApp's 24-hour reply window)
  last_message_at timestamptz NOT NULL DEFAULT now(),
  handled_by text,                                -- staff member who took over: the bot is quiet
  handled_at timestamptz,
  last_staff_at timestamptz,                      -- the bot answers again after 30 quiet minutes
  needs_person_at timestamptz,                    -- the customer asked for a person
  UNIQUE (org_id, sender_e164),
  FOREIGN KEY (org_id, customer_id) REFERENCES customers (org_id, id),
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id),
  FOREIGN KEY (org_id, handled_by) REFERENCES memberships (org_id, id),
  UNIQUE (org_id, id)
);
CREATE INDEX whatsapp_chats_org_recent ON whatsapp_chats (org_id, last_message_at DESC);

-- Messages now belong to a chat, and a staff reply says who sent it.
ALTER TABLE whatsapp_messages ADD COLUMN chat_id bigint;
ALTER TABLE whatsapp_messages ADD COLUMN sent_by text;
ALTER TABLE whatsapp_messages ADD FOREIGN KEY (org_id, chat_id) REFERENCES whatsapp_chats (org_id, id);
ALTER TABLE whatsapp_messages ADD FOREIGN KEY (org_id, sent_by) REFERENCES memberships (org_id, id);
CREATE INDEX whatsapp_messages_chat ON whatsapp_messages (chat_id, created_at);
