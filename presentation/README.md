# Presentation: clickable system flowchart

**Open:** double-click `system-flowchart.html` (works offline in any browser; nothing to install).

**Use it to explain the system:**
- Click any box: what happens, a salon example, the rule or error code, and where it is written in the PRD.
- **Walk-in story:** steps through Karthik's walk-in, box by box (Next / Back or arrow keys; Esc to exit).
- **Phase buttons 1â€“6:** jump to a part of the flow.
- **âˆ’ / Fit width / +:** zoom.

This is a **presentation aid**, not the salon software. Every fact comes from PRD v1, now archived at `day-03/archive/prd/salon-mvp-prd-v1.md` (v2 page: PRD v2). All people, branches and clients are fictional.

## v2 DRAFT (for discussion with Razeen)
`system-flowchart-v2.html` (clickable), `system-flowchart-v2.pdf` (one page) and `system-flowchart-v2.png`.
- **One column per role:** Owner Â· Branch manager Â· Receptionist Â· Customer (on WhatsApp) Â· Stylist (on their phone). No "System" column: rules appear as plain-language checks inside the journey.
- **Customer on WhatsApp (simulated):** book from home, nearby-branch suggestions when a branch is full, instant new suggestions if a slot was just taken, no front desk approval, and a one-click â˜… review.
- **Stylist phone page:** schedule, style notes with the client's ID and a photo (with consent), and their own ratings.
- The receptionist and WhatsApp are **two doors** sharing one search and **one safety check** (a stylist is never double-booked).
- Based on the developer's answers of 2026-11-18. **Not approved, and the PRD has not been updated.** The dashed box (reschedule/cancel on WhatsApp) is an open question.
- Story button: **Karthik on WhatsApp** (22 steps).
- Rebuild: `python -I "E:/webverse files/claude/salon/presentation/_source/build_page_v2.py"` (sources: `flowchart_v2_layout.py`, `details_v2.py`; unchanged steps reuse `details.py`).

## Updating it
- Box text and layout: `_source/flowchart_layout.py`
- Details shown when a box is clicked, and the walk-in story: `_source/details.py`
- Rebuild the page after any change:

```
python -I "E:/webverse files/claude/salon/presentation/_source/build_page.py"
```
