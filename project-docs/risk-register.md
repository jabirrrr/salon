# Risk register

Likelihood and impact: H / M / L. Owner: **Dev** = Mohamed (developer), **AI** = AI assistant, **Razeen** = founder. Sources: PRD §18, the four Day 4 audits, the UI-to-now audit.

| ID | Risk | Likelihood | Impact | Mitigation | Owner | Status |
|---|---|---|---|---|---|---|
| RK-01 | **Razeen's sign-off is delayed**, so no back-end work can start (G1) | M | H | Message drafted (`message-to-razeen-day4-signoff.md`); send it; prepare M2 tests and seed spec meanwhile | Dev | Open — message not sent |
| RK-02 | **Schedule slip:** the PRD plans build Days 5–10; Day 4 ended 2026-11-20 and M2 has not started (2026-11-23) | H | H | Use the PRD descoping order (§17); re-baseline the remaining days with Razeen (decision SCH-1) | Dev + Razeen | Open |
| RK-03 | **Prototype built before sign-off** (K1) — Razeen may want it changed or dropped | M | M | Disclosed in the architecture's founder summary and §12; his decision recorded in `decisions.md` (P-1) | Razeen | Open |
| RK-04 | Double booking under concurrency, now from two doors (PRD T1) | L | H | Exclusion constraints (developer's DB proof PASS); one booking function; AC-02/AC-14 tests | AI + Dev | Mitigated in design; API tests NOT RUN |
| RK-05 | Access leak across branches, salons or customers (PRD T2) | M | H | One permission function; composite foreign keys (DB proof PASS); AC-03/AC-15 table-driven tests; audit S4/S5 rules | AI | Open until M2–M6 tests pass |
| RK-06 | Mistakes in time rules (PRD T3) | M | M | One rules function; UTC + branch timezone; boundary tests; database timezone test (M2 issue I5) | AI | Open |
| RK-07 | Scope too big for the days left (R-PRD-2, R-PRD-4); developer new to back end | H | H | Tiers A–E; never cut A, B and the day view; checkpoints after M4 and M5 | Dev | Open |
| RK-08 | **Real WhatsApp** (D10-R2) differs from the simulator: limits, 24-hour window, test number up to 5 recipients (*to verify*) (R-PRD-5) | M | M | Adapter design in `integration.md`; test only with team numbers; keep the simulator for tests | AI + Dev | Open; needs Razeen's OK |
| RK-09 | AC-20 / NFR-09 ("no real message leaves the machine") conflict with D10-R2 | H | M | Listed in F10; reword AC-20 only if Razeen approves | Razeen | Open |
| RK-10 | Webhook security: forged or repeated Meta calls | M | H | Raw-body signature, `wamid` uniqueness, allowed senders (audit S1–S3) | AI | Designed; NOT RUN |
| RK-11 | Free hosting terms or limits change; Vercel free plan is "personal, non-commercial" (R-PRD-8) | M | M | Confirm with Razeen before deploying; the app also runs locally for the demo | Dev + Razeen | Open |
| RK-12 | Neon version or `btree_gist` differs from the laptop (DB-1) | L | M | Check on Neon before deploying; re-run the DB proof there | Dev | Open |
| RK-13 | Photos are sensitive personal data (R-PRD-6) | L | H | Consent required; sample images only; Tier E (Should) | AI | Open (not built) |
| RK-14 | Simulator does not prove identity (R-PRD-7) | M | L | Owner and branch managers only (C1); fake numbers only | AI | Mitigated in prototype (AI check) |
| RK-15 | **Unverified claims** in reports (honesty rule of the brief) | M | H | Evidence files that name who ran what; design check script's honesty scan; audits | AI + Dev | Ongoing |
| RK-16 | Developer has not re-run the latest check scripts (prototype 31, design 92) | H | M | Re-run and paste outputs | Dev | Open |
| RK-17 | Secrets leak (DB password, Meta token) | L | H | Only in `.env`/Vercel; `.gitignore` covers `.env*`; never in chat or `VITE_*` | Dev | Mitigated (git ignore checked, AI evidence) |
| RK-18 | Temporary assets ship (name and logo kept "for now", A-NAME; font approved, A-FONT) | M | M | Listed in `assets.md` and `decisions.md`; replace once decided | Dev + Razeen | Open |
| RK-19 | No real-world validation: interviews approved but not held (PRD B2) | H | M | Report in daily reports; hold interviews if time allows | Dev | Open |
| RK-20 | Nothing committed to git, so work can be lost | M | H | First commit after the developer's OK | Dev | Open |
