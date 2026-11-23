# Milestone 2 — Open issues and decisions

Milestone 2 = database, seed, sign-in and branch access (`milestone.md`). **Not started** — no back-end code exists.

## Blocking (gate)
| # | Item | Who / what is needed | Status |
|---|---|---|---|
| I1 | **G1: Razeen signs the Day 4 design** (architecture §12), including F10 (R-1, S-1, D10-R2, C1, DB-1) and the decision on the UI prototype made before sign-off | Developer sends `project-docs/message-to-razeen-day4-signoff.md`; Razeen replies | ⏳ Message drafted, **not sent** |
| I2 | Written evidence of Razeen's approval of D8–D15 and the OQ defaults (reported by the developer on 2026-11-20) | Developer saves his reply | ⏳ |

Gate items G2 (round-3 fixes), G3 (PostgreSQL 19) and G4 (git) are done — see `milestone.md`.

## Open — needed during this milestone
| # | Item | Who | Notes |
|---|---|---|---|
| I3 | Two-window test (DB-T5) has no saved output | Developer | Re-run and paste both windows; reported as passed on 2026-11-20 |
| I4 | Seed guard: the design checks that the database name *contains* `dev`, `test` or `demo`; Neon's default name is `neondb` and a name like `prod_devcopy` would pass | AI (when writing the loader) | Use an exact list (`salon_dev`, `salon_test`, `salon_demo`) and name the Neon database `salon_demo` (audit minor) |
| I5 | Database timezone: `ALTER DATABASE … SET timezone = 'UTC'` is not covered by the DB proof | AI + developer | Add a test: `SHOW timezone` on a fresh connection after migrating (audit minor) |
| I6 | `POST /api/staff` answering `409` reveals that an email is used in another salon | AI | Decide wording/behaviour when implementing (audit minor) |
| I7 | ~~A branch manager's absence for a shared stylist also empties the other branch~~ | Developer | **Decided 2026-11-23 (R-1a): allow, with a warning** naming the other branches and their affected bookings |
| I8 | `.gitignore` could also ignore `coverage/` and `.vercel/` | AI | Small, when tests and deploy arrive |
| I9 | Nothing committed to git yet | Developer | First commit of the prototype needs the developer's OK |

## Later milestones (recorded here so they are not lost)
| # | Item | Milestone |
|---|---|---|
| I10 | WhatsApp: track the 24-hour reply window per customer; rate-limit logging of bad signatures | 6 |
| I11 | Neon: check `btree_gist` and the PostgreSQL version Neon offers (DB-1) | 6 |
| I12 | Meta's 5-recipient limit for the test number: a search result says 5; Meta's get-started page doesn't state it — confirm in Meta's API Setup screen | 6 |

## Closed
| # | Item | Closed |
|---|---|---|
| — | Round-3 Day 4 design fixes (G2) | 2026-11-20 |
| — | PostgreSQL installed and working (G3) | 2026-11-20 (developer's run) |
| — | Git repository set up (G4) | 2026-11-20 (AI ran `git init`) |
| — | DB proof incl. buffer and CHECK tests (audit S7) | 2026-11-21 (developer's run) |
