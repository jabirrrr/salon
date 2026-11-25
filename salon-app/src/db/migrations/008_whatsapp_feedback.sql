-- 008_whatsapp_feedback.sql — after-visit rating on WhatsApp (decision D13, PRD §22 W-40..W-42), developer 2026-11-26.
-- The rating and comment go into the existing appointments.rating / rating_comment columns.
-- feedback_requested_at marks that the ONE feedback request for this visit was sent (BR-111: never twice).
ALTER TABLE appointments ADD COLUMN feedback_requested_at timestamptz;
