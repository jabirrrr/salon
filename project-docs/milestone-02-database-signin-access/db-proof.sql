-- Database proof for the Day 4 design (architecture §10; milestone-02-database-signin-access test.md T1–T4, T6).
-- Extended 2026-11-21 (audit S7): CHECK rules, a 15-minute buffer, and a cross-salon customer.
-- Verification only, NOT app code: it builds a tiny copy of the key tables in a separate
-- schema called "proof" inside salon_test, then tries good and bad bookings.
-- Run (PowerShell):
--   psql -U postgres -d salon_test -f "E:\webverse files\claude\salon\project-docs\milestone-02-database-signin-access\db-proof.sql"
-- Some steps are SUPPOSED to fail with ERROR; that is the proof. psql carries on after each error.

\set VERBOSITY verbose
\pset pager off
CREATE EXTENSION IF NOT EXISTS btree_gist SCHEMA public;
DROP SCHEMA IF EXISTS proof CASCADE;
CREATE SCHEMA proof;
SET search_path = proof, public;
SET timezone = 'UTC';

-- Minimal tables with the design's rules: composite (org_id, id) keys and the two exclusion constraints
CREATE TABLE orgs (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE branches (id text PRIMARY KEY, org_id text NOT NULL REFERENCES orgs(id), name text, UNIQUE (org_id, id));
CREATE TABLE staff (id text PRIMARY KEY, org_id text NOT NULL REFERENCES orgs(id), UNIQUE (org_id, id));
CREATE TABLE customers (id text PRIMARY KEY, org_id text NOT NULL REFERENCES orgs(id), name text, UNIQUE (org_id, id));
CREATE TABLE appointments (
  id text PRIMARY KEY,
  org_id text NOT NULL,
  branch_id text NOT NULL,
  staff_id text NOT NULL,
  customer_id text NOT NULL,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  block_end_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('booked','completed','cancelled','no_show','rescheduled')),
  CHECK (end_at > start_at),
  CHECK (block_end_at >= end_at),
  FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id),
  FOREIGN KEY (org_id, staff_id) REFERENCES staff (org_id, id),
  FOREIGN KEY (org_id, customer_id) REFERENCES customers (org_id, id)
);
ALTER TABLE appointments ADD CONSTRAINT no_stylist_overlap
  EXCLUDE USING gist (staff_id WITH =, tstzrange(start_at, block_end_at, '[)') WITH &&)
  WHERE (status IN ('booked', 'completed'));
ALTER TABLE appointments ADD CONSTRAINT no_customer_overlap
  EXCLUDE USING gist (customer_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
  WHERE (status IN ('booked', 'completed'));

-- Fictional data (PRD §30): two salons, ST1 and ST2, customers Asha (C1), Ravi (C2), Karthik (C3)
INSERT INTO orgs VALUES ('demo', 'Demo Salon Co.'), ('other', 'Other Salon Ltd.');
INSERT INTO branches VALUES ('north', 'demo', 'North'), ('xmain', 'other', 'X-Main');
INSERT INTO staff VALUES ('st1', 'demo'), ('st2', 'demo');
INSERT INTO customers VALUES ('c1', 'demo', 'Asha'), ('c2', 'demo', 'Ravi'), ('c3', 'demo', 'Karthik'), ('xc1', 'other', 'X-C1');

\echo
\echo '=== T1a: ST2 books Ravi 14:30-15:15 (Thu 26 Nov, IST).  EXPECT: INSERT 0 1'
INSERT INTO appointments VALUES ('a1','demo','north','st2','c2',
  '2026-11-26 14:30+05:30','2026-11-26 15:15+05:30','2026-11-26 15:15+05:30','booked');

\echo
\echo '=== T1b: ST2 again 15:00-15:45 for Karthik (overlaps 14:30-15:15).  EXPECT: ERROR 23P01 ... no_stylist_overlap'
INSERT INTO appointments VALUES ('a2','demo','north','st2','c3',
  '2026-11-26 15:00+05:30','2026-11-26 15:45+05:30','2026-11-26 15:45+05:30','booked');

\echo
\echo '=== T2: ST2 15:15-16:00 for Karthik, right after 15:15 (back-to-back).  EXPECT: INSERT 0 1'
INSERT INTO appointments VALUES ('a3','demo','north','st2','c3',
  '2026-11-26 15:15+05:30','2026-11-26 16:00+05:30','2026-11-26 16:00+05:30','booked');

\echo
\echo '=== T3: a Demo Salon booking pointing at Other Salon''s branch X-Main.  EXPECT: ERROR 23503 (foreign key)'
INSERT INTO appointments VALUES ('a4','demo','xmain','st2','c1',
  '2026-11-27 11:00+05:30','2026-11-27 11:45+05:30','2026-11-27 11:45+05:30','booked');

\echo
\echo '=== T4a: cancel Ravi''s 14:30 booking.  EXPECT: UPDATE 1'
UPDATE appointments SET status = 'cancelled' WHERE id = 'a1';
\echo '=== T4b: now book Asha with ST2 at 14:30-15:15 (the freed time).  EXPECT: INSERT 0 1'
INSERT INTO appointments VALUES ('a5','demo','north','st2','c1',
  '2026-11-26 14:30+05:30','2026-11-26 15:15+05:30','2026-11-26 15:15+05:30','booked');

\echo
\echo '=== T6: Karthik (already with ST2 15:15-16:00) also booked with ST1 15:30-16:15.  EXPECT: ERROR 23P01 ... no_customer_overlap'
INSERT INTO appointments VALUES ('a6','demo','north','st1','c3',
  '2026-11-26 15:30+05:30','2026-11-26 16:15+05:30','2026-11-26 16:15+05:30','booked');

\echo
\echo '=== T7 (added after the audit, S7): a booking that ends before it starts.  EXPECT: ERROR 23514 (check constraint)'
INSERT INTO appointments VALUES ('a7','demo','north','st1','c2',
  '2026-11-27 12:00+05:30','2026-11-27 11:00+05:30','2026-11-27 11:00+05:30','booked');

\echo
\echo '=== T8a: ST1 books Ravi 12:00-12:45 with a 15-minute buffer (stylist busy until 13:00).  EXPECT: INSERT 0 1'
INSERT INTO appointments VALUES ('a8','demo','north','st1','c2',
  '2026-11-27 12:00+05:30','2026-11-27 12:45+05:30','2026-11-27 13:00+05:30','booked');
\echo '=== T8b: ST1 at 12:45 for Asha (inside the buffer).  EXPECT: ERROR 23P01 ... no_stylist_overlap'
INSERT INTO appointments VALUES ('a9','demo','north','st1','c1',
  '2026-11-27 12:45+05:30','2026-11-27 13:30+05:30','2026-11-27 13:30+05:30','booked');
\echo '=== T8c: Ravi with ST2 at 12:45 (the buffer is the stylist''s, not the customer''s).  EXPECT: INSERT 0 1'
INSERT INTO appointments VALUES ('a10','demo','north','st2','c2',
  '2026-11-27 12:45+05:30','2026-11-27 13:30+05:30','2026-11-27 13:30+05:30','booked');

\echo
\echo '=== T9: a Demo Salon booking for Other Salon''s customer X-C1.  EXPECT: ERROR 23503 (foreign key)'
INSERT INTO appointments VALUES ('a11','demo','north','st1','xc1',
  '2026-11-28 11:00+05:30','2026-11-28 11:45+05:30','2026-11-28 11:45+05:30','booked');

\echo
\echo '=== Final table.  EXPECT 5 rows: a1 cancelled; a3, a5, a8, a10 booked (a2, a4, a6, a7, a9, a11 were refused)'
SELECT id, staff_id AS stylist, customer_id AS customer,
       to_char(start_at AT TIME ZONE 'Asia/Kolkata', 'HH24:MI') AS starts,
       to_char(end_at AT TIME ZONE 'Asia/Kolkata', 'HH24:MI') AS ends, status
FROM appointments ORDER BY start_at, id;
