# Migration

**Migration status: Not applicable based on the current PRD.**

- There is no existing salon system, database or user base to move from; the product starts empty and is filled by the seed loader (PRD §30).
- The M1 prototype's in-browser data (`salon-app/client/src/data/seed.js`) is **not migrated**. The real seed loader (M2) loads PRD §30 plus the S-1 rows into PostgreSQL; the prototype's copy is then replaced by API calls (M3).
- Database **schema** changes during the project are handled by numbered migration files (ADR-08) — that is ordinary development, not a data migration.

If a real salon's data ever has to be imported (after the MVP), this file must be rewritten with sources, mapping, backups, rollback and validation — and it needs Razeen's approval first.
