# Parallel work: sessions, file ownership, merge rules

Set up 2026-11-23 at the developer's request ("act as a coordinator … create parallel sessions for front end, back end and security … raise a PR and merge it without a conflict"). **Coordinator:** the main session. **Merging:** each session works on its own git branch in its own worktree; when it reports done, the coordinator reviews the diff and merges it into `main` locally (developer's choice: no GitHub yet).

## Ownership (a session edits ONLY its own files)
| Session | Branch prefix | Owns (may edit) | May read |
|---|---|---|---|
| **Backend** | `backend/…` | `salon-app/src/routes/**`, `salon-app/src/services/**`, `salon-app/src/db/**` (except `guard.js`), `salon-app/src/lib/**`, `salon-app/tests/01-*`, `02-*`, `03-*`, `salon-app/package.json` (server deps) | everything |
| **Frontend** | `frontend/…` | `salon-app/client/**` | everything |
| **Security** | `security/…` | `salon-app/src/middleware/**` (new), `salon-app/tests/04-security*`, `project-docs/security-review.md` (new); **at most a few lines** in `salon-app/src/app.js` to plug in its middleware | everything |
| **QA & docs** | `qa/…` | `project-docs/**` except `security-review.md` and `parallel-work.md`; `salon-app/tests/manual/**` (new) | everything |
| **Coordinator** | `main` | `salon-app/src/app.js` (shared wiring), `salon-app/src/db/guard.js`, `.gitignore`, `project-docs/parallel-work.md`, `project-docs/decisions.md` (decision rows), merges | everything |

If a session needs a change in a file it doesn't own, it writes the request in its final report instead of editing.

## Shared rules (every session)
1. **Honesty:** never say something was run, tested or works unless output proves it; say who ran it (an AI session or the developer). AI test runs count as AI runs; the developer's own run is still needed.
2. **Fictional data only** (+91-90000-00xxx); never "revenue"; no secrets in code, docs or chat. `.env` is never committed.
3. **Today's scope** (decision SCH-1): PRD Tiers A + B + weekly summary + desk slot search. Cut: WhatsApp door, online deploy, Should items, staff/service editing screens.
4. **Database:** each session uses its **own test database** `salon_test_<session>` (e.g. `salon_test_backend`) so test runs never collide. Create it with `node src/db/create-db.js salon_test_<session>` (from `salon-app/`) after copying `.env` (see below).
5. **`.env`:** worktrees don't contain it (it is git-ignored). Copy `E:\webverse files\claude\salon\salon-app\.env` into your worktree's `salon-app\` folder, then change `TEST_DATABASE_URL` to your own database name. Never print it.
6. Commit small, clear commits on your branch. Don't push anywhere. Don't merge into `main` — the coordinator does.
7. Report at the end: branch name, what changed, test output (pasted), open issues, requests for files you don't own.
