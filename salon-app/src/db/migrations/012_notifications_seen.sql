-- 012_notifications_seen.sql — the notification bell (decision NTF-1). Each person's "seen up to" mark is the id of the
-- last booking event they have seen (an id, not a time: the laptop runs on a fixed demo clock, so times can repeat).
ALTER TABLE memberships ADD COLUMN notifications_seen_event_id bigint NOT NULL DEFAULT 0;
-- Everything that already happened counts as seen, so the bell starts quiet and lights up only for new changes.
UPDATE memberships SET notifications_seen_event_id = (SELECT coalesce(max(id), 0) FROM appointment_events);
