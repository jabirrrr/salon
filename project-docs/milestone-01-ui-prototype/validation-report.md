# Milestone 1 — Validation report

**Run by the AI assistant on 2026-11-20. The developer has not run it yet.**

| Check | Result (AI run) | Saved evidence |
|---|---|---|
| `npm install` | 84 packages added; npm reported 2 moderate audit warnings and an install-script notice for esbuild | None (AI terminal only) |
| `npm run check` | 18/18 passed | None (AI terminal only) |
| `npm run build` | Built with no errors | None (AI terminal only) |
| Manual T1–T12 (`test.md`) | Behaved as expected after the four fixes in the implementation report | None (AI browser session, screenshots not saved) |

## Developer's run (2026-11-20, pasted in chat)

`npm install`: up to date, 91 packages audited; the same 2 moderate audit warnings and esbuild install-script notice. `npm run dev`: Vite 6.4.6 started on **http://localhost:5174/**, because 5173 was already used by the AI's preview server. `npm run check`, full output:

```text
> salon-client@0.1.0 check
> node scripts/check-prototype.mjs

[PASS] Weekly summary north matches PRD §30.8
[PASS] Weekly summary central matches PRD §30.8
[PASS] Weekly summary south matches PRD §30.8
[PASS] Central rating 4.5 from 2 (PRD §30.8)
[PASS] Needs action lists exactly B01 and B02
[PASS] R-Central at North -> 403
[PASS] Central Tue 1 Dec -> BRANCH_CLOSED
[PASS] Hair colour 19:00 South ends at closing -> OK
[PASS] Hair colour 19:30 South -> OUTSIDE_BRANCH_HOURS
[PASS] Desk booking in the past -> START_IN_PAST
[PASS] ST2 at Central on a Wednesday -> STAFF_NOT_ON_SHIFT_AT_BRANCH
[PASS] WhatsApp bridal makeup -> SERVICE_NOT_ON_WHATSAPP
[PASS] WhatsApp 20 minutes ahead -> OUTSIDE_BOOKING_WINDOW
[PASS] Overlap for one stylist -> STAFF_CONFLICT
[PASS] Back-to-back is fine ([) ranges)
[PASS] Other Salon Ltd. rows never reach Demo slot search
[PASS] Every phone is in the fake range
[PASS] No 'revenue' in the seed

18/18 checks passed
```

`[YOU]` Still to do: click through T1–T15 (`test.md`, section B) and re-run the 31-check version.

## Later AI runs
| Date | Check | Result | Evidence |
|---|---|---|---|
| 2026-11-21 | `npm run check` (31 checks, after the UI-to-now audit fixes) | 31/31 | `evidence-ai-check-31-2026-11-21.txt` |
| 2026-11-21 | Browser check of the WhatsApp fixes (menu "Change or cancel", Midtown suggestions) | as expected | none saved (described in `../audit-2026-11-20-ui-to-now.md`, Fix record) |

## Post-milestone analysis (protocol §19, written 2026-11-23)
| Question | Answer |
|---|---|
| What was planned? | `milestone.md`: the PRD screens in the reference style, fake data, no back end |
| What was built? | All in-scope screens, plus things added on the developer's request: 5 branches (S-1), branch managers' own-branch scope (R-1), phone box (M1-2), 12 h / 24 h (M1-3), redesigned sign-in, summary rows that open their bookings |
| Identical to the plan? | No. Changes are recorded as CH-001–CH-008 in `../changelog.md`. The biggest: **the prototype was built before Razeen's Day 4 sign-off** (CH-001, audit K1) |
| Requirements covered? | Prototype coverage per requirement is in `../requirements-traceability.md`; none counts as implemented, because the rules run in the browser on fake data |
| Defects found and fixed | 4 during the build; the "buttons not responding" round; audit K2 (id clash), U1 (completed too early), U2 (WhatsApp cancel), U3 (log shared across salons), U4 (§9.5 ordering) |
| Permissions | Role menus, branch picker and simulator access follow R-1 and C1 (AI check A-16–A-28); the real enforcement is server-side in M2+ |
| Edge cases | Past and off-shift times, closures, buffers (0 in the seed), duplicate phones, other salon: checked by the AI check script |
| Responsive | Agenda list and bottom bar at 375 px (AI browser check on 2026-11-20, not saved); developer test T12 NOT RUN |
| Errors and states | Error notes with the error name; empty states; error boundary instead of a blank page |
| Security / privacy | Fake data only; no phone numbers on the stylist page; nothing sent; Google Fonts request flagged (`../integration.md`) |
| Broke earlier work? | No regression in the check script (18 → 31 checks, all PASS in the AI run) |
| Docs match the build? | Yes after the 2026-11-21 audit fixes and this update |
| Technical debt | The rules are a browser copy that must be replaced by API calls in M3; accessibility items (issue I14); minor items I10–I15 |
| Problems for later milestones? | Screens must switch to the API (M3); ids, times and states must come from the server; the placeholder name, logo and font must be replaced once decided |

## Gate
**🟡 PASS WITH NON-BLOCKING ISSUES.**
- Automatic checks: the developer ran the 18-check version (18/18, full output above); the AI ran the 31-check version (31/31, `evidence-ai-check-31-2026-11-21.txt`).
- **Not yet done:** the developer's manual walk-through (T1–T15) and re-run of the 31 checks.
- Razeen's keep / change / drop decision on the prototype (P-1) is open, and so are the placeholder assets (A-NAME, A-FONT, A-ICONS).
- None of these blocks M2, which waits for G1 anyway.
