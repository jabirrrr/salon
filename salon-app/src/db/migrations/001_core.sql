-- 001_core.sql — the MVP tables (Day 4 ERD, today's scope: PRD Tiers A + B + summary/search).
-- Not in this migration (cut for today, decision SCH-1): style photos, reviews table, message log,
-- chat sessions, WhatsApp inbound, slot tokens. Ids are text so the PRD §30 seed ids (C1, A01 …) can be kept.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Organizations (tenants)
CREATE TABLE orgs (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL,
  whatsapp_number text UNIQUE,
  late_cancel_window_hours int NOT NULL DEFAULT 24 CHECK (late_cancel_window_hours BETWEEN 1 AND 168),
  booking_horizon_days int NOT NULL DEFAULT 14 CHECK (booking_horizon_days BETWEEN 1 AND 60),
  min_notice_minutes int NOT NULL DEFAULT 30 CHECK (min_notice_minutes BETWEEN 0 AND 240),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- People: one login (users), one role in one salon (memberships), bookable stylists (staff)
CREATE TABLE users (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  display_name text NOT NULL,
  must_change_password boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE memberships (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL REFERENCES orgs(id),
  user_id text NOT NULL UNIQUE REFERENCES users(id),
  role text NOT NULL CHECK (role IN ('owner', 'branch_manager', 'receptionist', 'stylist')),
  active boolean NOT NULL DEFAULT true,
  UNIQUE (org_id, id)
);

CREATE TABLE branches (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL REFERENCES orgs(id),
  name text NOT NULL,
  area text NOT NULL,
  address text NOT NULL,
  phone text NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  archived_at timestamptz,
  UNIQUE (org_id, id),
  UNIQUE (org_id, name)
);

CREATE TABLE branch_hours (
  org_id text NOT NULL,
  branch_id text NOT NULL,
  weekday int NOT NULL CHECK (weekday BETWEEN 1 AND 7),          -- ISO: 1 = Monday
  open_time time NOT NULL,
  close_time time NOT NULL CHECK (close_time > open_time),
  PRIMARY KEY (branch_id, weekday),
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id)
);

CREATE TABLE branch_access (
  org_id text NOT NULL,
  membership_id text NOT NULL,
  branch_id text NOT NULL,
  PRIMARY KEY (membership_id, branch_id),
  FOREIGN KEY (org_id, membership_id) REFERENCES memberships (org_id, id),
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id)
);

CREATE TABLE staff (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL,
  membership_id text NOT NULL UNIQUE,
  display_name text NOT NULL,
  UNIQUE (org_id, id),
  FOREIGN KEY (org_id, membership_id) REFERENCES memberships (org_id, id)
);

CREATE TABLE services (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL REFERENCES orgs(id),
  name text NOT NULL,
  duration_minutes int NOT NULL CHECK (duration_minutes BETWEEN 5 AND 600),
  buffer_minutes int NOT NULL DEFAULT 0 CHECK (buffer_minutes BETWEEN 0 AND 60),
  price numeric(10, 2) NOT NULL CHECK (price >= 0),
  bookable_on_whatsapp boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (org_id, id),
  UNIQUE (org_id, name)
);

CREATE TABLE shifts (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL,
  staff_id text NOT NULL,
  branch_id text NOT NULL,
  weekday int NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time time NOT NULL,
  end_time time NOT NULL CHECK (end_time > start_time),
  FOREIGN KEY (org_id, staff_id) REFERENCES staff (org_id, id),
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id)
);
CREATE INDEX idx_shifts_staff ON shifts (staff_id, weekday);

CREATE TABLE branch_closures (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL,
  branch_id text NOT NULL,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date >= start_date),
  created_by text,
  withdrawn_at timestamptz,
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id),
  FOREIGN KEY (org_id, created_by) REFERENCES memberships (org_id, id)
);
CREATE INDEX idx_closures_branch ON branch_closures (branch_id, start_date);

CREATE TABLE staff_absences (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL,
  staff_id text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date >= start_date),
  reason text NOT NULL CHECK (length(reason) BETWEEN 1 AND 80),
  created_by text,
  withdrawn_at timestamptz,
  FOREIGN KEY (org_id, staff_id) REFERENCES staff (org_id, id),
  FOREIGN KEY (org_id, created_by) REFERENCES memberships (org_id, id)
);

CREATE TABLE customers (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL REFERENCES orgs(id),
  display_name text NOT NULL CHECK (length(display_name) BETWEEN 1 AND 80),
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  created_via text NOT NULL,
  photo_consent boolean NOT NULL DEFAULT false,
  style_note text,
  style_note_by text,
  UNIQUE (org_id, phone_e164),
  UNIQUE (org_id, id)
);

CREATE TABLE appointments (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  org_id text NOT NULL,
  branch_id text NOT NULL,
  staff_id text NOT NULL,
  customer_id text NOT NULL,
  service_id text NOT NULL,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  block_end_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('booked', 'completed', 'cancelled', 'no_show', 'rescheduled')),
  source text NOT NULL CHECK (source IN ('front_desk', 'whatsapp')),
  created_by text,                                        -- membership; NULL = WhatsApp bot
  price_at_booking numeric(10, 2) NOT NULL,
  walk_in boolean NOT NULL DEFAULT false,
  cancel_reason text CHECK (cancel_reason IN ('customer', 'salon_initiated')),
  cancelled_at timestamptz,
  is_late boolean,
  marked_at timestamptz,
  rescheduled_from_id text UNIQUE,
  reschedule_reason text CHECK (reschedule_reason IN ('customer', 'salon_initiated')),
  rating int CHECK (rating BETWEEN 1 AND 5),
  rating_comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, id),
  CHECK (end_at > start_at),
  CHECK (block_end_at >= end_at),
  CHECK ((source = 'whatsapp') = (created_by IS NULL)),
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id),
  FOREIGN KEY (org_id, staff_id) REFERENCES staff (org_id, id),
  FOREIGN KEY (org_id, customer_id) REFERENCES customers (org_id, id),
  FOREIGN KEY (org_id, service_id) REFERENCES services (org_id, id),
  FOREIGN KEY (org_id, created_by) REFERENCES memberships (org_id, id),
  FOREIGN KEY (org_id, rescheduled_from_id) REFERENCES appointments (org_id, id)
);
-- The core guarantees (architecture §6.2): created in this order, stylist rule first.
ALTER TABLE appointments ADD CONSTRAINT no_stylist_overlap
  EXCLUDE USING gist (staff_id WITH =, tstzrange(start_at, block_end_at, '[)') WITH &&)
  WHERE (status IN ('booked', 'completed'));
ALTER TABLE appointments ADD CONSTRAINT no_customer_overlap
  EXCLUDE USING gist (customer_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
  WHERE (status IN ('booked', 'completed'));
CREATE INDEX idx_appointments_day ON appointments (org_id, branch_id, start_at);
CREATE INDEX idx_appointments_customer ON appointments (org_id, customer_id, start_at);

CREATE TABLE appointment_events (
  id bigserial PRIMARY KEY,
  org_id text NOT NULL,
  appointment_id text NOT NULL,
  seq int NOT NULL,
  from_status text,
  to_status text NOT NULL,
  actor_membership_id text,                               -- NULL = customer / WhatsApp bot / seed
  note text,
  at timestamptz NOT NULL,
  UNIQUE (appointment_id, seq),
  FOREIGN KEY (org_id, appointment_id) REFERENCES appointments (org_id, id),
  FOREIGN KEY (org_id, actor_membership_id) REFERENCES memberships (org_id, id)
);

-- Global (not tenant) tables
CREATE TABLE login_attempts (
  id bigserial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('sign_in', 'customer_lookup', 'change_password')),
  email_lower text NOT NULL,
  succeeded boolean NOT NULL,
  at timestamptz NOT NULL
);
CREATE INDEX idx_login_attempts ON login_attempts (kind, email_lower, at);

CREATE TABLE access_denied_log (
  id bigserial PRIMARY KEY,
  org_id text,
  user_id text,
  method text NOT NULL,
  path text NOT NULL,
  code int NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

-- Session store: the table connect-pg-simple expects
CREATE TABLE session (
  sid varchar NOT NULL PRIMARY KEY,
  sess json NOT NULL,
  expire timestamp(6) NOT NULL
);
CREATE INDEX idx_session_expire ON session (expire);
