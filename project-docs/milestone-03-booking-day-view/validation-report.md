# Milestone 3 — Validation report

**Not validated.** On 2026-11-23 no test in `test.md` has been run against a database, and no screen has been checked on the real app. Nothing here is PASS.

| Check | Who ran it | When | Result | Evidence |
|---|---|---|---|---|
| Automated tests M3-A1–A11 (`npm test`) | — | — | NOT RUN | — |
| Manual screen tests M3-M1–M8 (`salon-app/tests/manual/evening-demo-checklist.md`) | — | — | NOT RUN | — |
| Developer's own run (required by the internship brief) | — | — | NOT RUN | — |

**How to fill this in:** paste the full `npm test` output into a file in this folder (`evidence-npm-test-<date>-<who>.txt`), name who ran it (AI session or developer), then update each row in `test.md`.

**Gate: 🔴** until M3-A1, M3-A2, M3-A4, M3-A5 and M3-M3 are PASS with saved output.

**Update after merging `main` (a6a011c):** an AI session (the coordinator) ran `npm test` on Neon and saved `../milestone-02-database-signin-access/evidence-neon-npm-test-ai-run.txt` — 37/37 passing, which includes every automated test of this milestone by name. The statuses in `test.md` are **left NOT RUN** as this folder's brief asked; the coordinator decides whether to record that AI run here as "PASS (AI run)". The developer's own run and every manual test remain NOT RUN.
