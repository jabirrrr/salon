# Milestone 1 — Clickable UI prototype

| Field | Value |
|---|---|
| Started | 2026-11-20 |
| Asked by | Developer, in chat: "use this template as reference build a UI for our product" + Dribbble link |
| Visual reference | Dribbble shot "SaaS Product Design for U.S. Immigration Lawyers" (Yevhen Ranok / RANOK) — **look only**: lavender canvas, slim icon rail, white rounded cards, pastel state pills, corner "notch" button. No images, text or assets were copied |
| Content source | PRD v2 (`day-03/docs/prd/salon-mvp-prd-v1.md`) §9.2, §14, §21, §30 seed; Day 4 wireframes W1, W3–W12 |
| Code | `salon-app/client/` (React 18 + Vite 6 + Tailwind 4, JavaScript per ADR-01) |
| Status | Built and checked by the AI assistant; the developer ran the 18-check version (18/18, `validation-report.md`). After the 2026-11-20 audit fixes: 31 checks, AI run 31/31 (`evidence-ai-check-31-2026-11-21.txt`), **not yet re-run by the developer**. **Not reviewed by Razeen** — built before his Day 4 sign-off, now disclosed in the architecture's founder summary (audit K1) |

## Scope
**In:** sign-in with demo accounts, branch selector, day view (W6: desktop grid + phone agenda), booking (W7) with a live rule check and "next free times", booking detail with cancel / no-show / complete (W8), move (W9: same branch, reason required), Needs action (W10), stylist phone page (W11), access denied (W12), stylists board, customers board, hours / closures / absences (W5; shifts read-only), weekly summary, WhatsApp simulator (owner and branch managers, C1), staff & services (W4; read-only except the WhatsApp toggle).

**Out:** back end, database, real sign-in and passwords (W1b), saving data (a reload starts again from the seed), editing shifts / staff / prices, photo upload, rating entry, booking at another branch with slot tokens.

## Done when
- `npm run check` passes (seed and rules reproduce PRD §30.8 and the §9.2 examples).
- `npm run build` succeeds.
- Every screen in scope opens without console errors at 1440 px and 375 px.
- The developer runs it on their laptop and records the output (`[YOU]`).
