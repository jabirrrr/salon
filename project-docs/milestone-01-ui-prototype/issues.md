# Milestone 1 — Open issues and decisions

| # | Item | Who / what is needed |
|---|---|---|
| I1 | Product name "Salon Desk" and the sparkle logo | **Kept for now by the developer on 2026-11-23 (A-NAME)**; revisit if a real name or logo is chosen |
| I2 | ~~`lucide-react` was added for icons~~ | **Closed 2026-11-23:** developer keeps it (A-ICONS) |
| I3 | ~~WhatsApp simulator access (audit round 3, C1)~~ | **Closed 2026-11-20:** developer chose owner and branch managers |
| I4 | Nothing is saved; a page reload starts again from the seed | Expected until the back end (Milestone 2+) |
| I5 | Not built yet: W1b password change, editing shifts / staff / prices, photo upload, rating entry, cross-branch booking with slot tokens | Later milestones |
| I6 | npm reported 2 moderate audit warnings (development tools) | Check `npm audit` before anything goes online |
| I7 | The Dribbble design belongs to its author; it is used as visual inspiration only | Keep it that way: never copy its images or text |
| I8 | ~~The round-3 Day 4 design fixes~~ | **Closed 2026-11-20:** applied (`day-04/docs/design-audit-3-2026-11-20.md`, Fix record) |
| I9 | **Razeen has not seen the prototype; it was made before his Day 4 sign-off** (audit K1, now disclosed in the architecture) | Razeen: keep as a design preview / change / throw away |
| I10 | Cancel reason is pre-selected ("Customer asked"); wireframe W8 says the reason must be chosen | Fix: no default, Cancel disabled until a reason is picked (audit minor) |
| I11 | Needs action ignores a deactivated stylist and edited opening hours (cannot happen yet: hours and staff can't be edited in the prototype) | Fix when editing arrives (audit minor) |
| I12 | Customer-overlap check counts the stylist's clean-up buffer; PRD §9.1: buffer is for the stylist only (all buffers are 0 today) | Fix in `rules.js` (audit minor) |
| I13 | Wireframes W2/W3 still show 3 branches; the prototype has 5 (S-1) | Update the wireframes (audit minor) |
| I14 | Accessibility: clicking a free time works with a mouse only; search boxes have no label; new chat replies aren't announced to screen readers | Fix (audit minor) |
| I15 | Seed: A07/A08 cancelled at 08:35; PRD §8 says 08:40 (no number changes) | Align with the PRD (audit minor) |
| I16 | The developer has not re-run the latest 31-check version | Developer: `npm run check`, paste output into `validation-report.md` |
