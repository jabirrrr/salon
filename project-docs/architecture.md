# Architecture (pointer)

The architecture is **not duplicated here**. The source documents are:

| Document | What it holds |
|---|---|
| `day-04/docs/architecture/salon-architecture.md` | Founder summary, stack and sign-in (§2), components (§3), tenant isolation (§4), permissions (§5), booking transactions and no-overlap (§6), data model (§7), errors (§8), security (§9), verification (§10), PRD corrections F1–F10 (§11), **sign-off list (§12)**, ADR-01–11 (§13) |
| `day-04/docs/architecture/salon-erd.mmd` | Entity relationship diagram (Mermaid) with keys, checks and indexes |
| `day-04/docs/architecture/salon-api-contracts.md` | Endpoints by screen, the WhatsApp door (§2.7), error names, contract tests |
| `day-04/docs/design/salon-wireframes.md` | Screens W1–W12 (+ W1b) |

**Status:** draft, awaiting Razeen's sign-off.

## Changes since the Day 4 draft (all listed for Razeen)
| Change | Where | Record |
|---|---|---|
| Branch managers run their own branch (hours, closures, their staff); limits on shared staff and timezone | arch §5, API §2.2 | R-1, audit S4/S5 |
| Five demo branches | seed (PRD §30), prototype | S-1 |
| Real WhatsApp through Meta's test number; signature, idempotency, allowed senders | arch §4, §9; API §2.7; ERD `whatsapp_inbound`, `orgs.meta_phone_number_id` | D10-R2, audit S1–S3, D6 |
| Simulator for owner and branch managers, salon number from the server | arch §4, API §2.7 | audit round 3 C1 |
| PostgreSQL 19 on the laptop | arch §2 | DB-1 |
| Round-3 fixes: history sequence number, real clock for tokens, 15-minute grid after check 2, password flow | arch §6, ERD, API | `day-04/docs/design-audit-3-2026-11-20.md` |
