# Milestone 1 — Implementation report

## Files (`salon-app/client/`)
| File | What it does |
|---|---|
| `package.json`, `vite.config.js`, `index.html`, `.gitignore`, `README.md` | Project set-up and run steps; Outfit font from Google Fonts |
| `src/main.jsx`, `src/App.jsx` | Start-up; routes per role (stylist → phone page; no branch → 403 page) |
| `src/index.css` | Design tokens and pastel pill styles (the reference's look) |
| `src/store.jsx` | In-memory state and actions: book, cancel, no-show, complete, move, customers, closures, absences, chat log |
| `src/data/seed.js` | PRD §30 seed, fictional only; prototype clock Sun 29 Nov 2026 18:00 IST |
| `src/lib/rules.js` | PRD §9.2 checks, slot search, Needs action, late flag, allowed state changes |
| `src/lib/summary.js`, `src/lib/time.js` | Weekly counts; date, phone and rupee helpers |
| `src/components/` | Shell (icon rail, header, phone bottom bar), UI pieces, booking pop-up, booking panel, mini table, error boundary |
| `src/pages/` | Sign-in, Day view, Needs action, Stylists, Customers, Hours, Summary, WhatsApp simulator, Setup, Denied, `stylist/MySchedule` |
| `scripts/check-prototype.mjs` | The 18 automatic checks |

## Choices made without asking (all reversible; see `issues.md`)
- **JavaScript**, not TypeScript (ADR-01).
- Dependencies: `react-router-dom` (already in PRD §39) and `lucide-react` (icons, new).
- Placeholder product name **"Salon Desk"** and a generic sparkle logo.
- The booking rules are copied into the browser so the prototype behaves realistically. In the real app they live only on the server, with the database constraint as the final guarantee.
- The WhatsApp simulator uses the signed-in user's own salon number. First owner-only; the developer then chose **owner and branch managers** for audit round 3 C1.
- Stylists are shown by seed code (ST1…) because the PRD gives them no names. Avatars are initials, never photos.

## Problems found while testing, and fixed
1. The WhatsApp page crashed ("destroy is not a function"): an effect returned a value. Fixed, and an error boundary was added so a crash shows a message instead of a blank page.
2. The booking pop-up showed the same error twice. Fixed.
3. Hour lines did not line up with the time labels. Replaced with drawn lines.
4. Choosing "Northtown" on WhatsApp listed South first. The chosen area now comes first (PRD §9.5).

## Changes after the developer's feedback (2026-11-20: "i dont like the login page and most of the buttons are not responding")
The AI clicked through every page in the developer's copy (port 5174): the pop-ups, arrows and toggles worked. The problem was **things that looked like buttons but did nothing**, and buttons that the rules always refused. Fixed:
- **Login page redesigned**: a normal email + password form ("Email or password is not correct" for unknown emails; the prototype does not check passwords), eight compact demo-account tiles, and a preview panel in the reference style.
- **Weekly summary rows** are now buttons: each opens the bookings behind that number, and each booking opens its panel.
- **"+5 more"** in the card tables is now a "Show more / Show less" button.
- **Booking panel**: Move / Cancel / No-show / Completed are greyed out when the rules don't allow them, with a line saying why (for example "unlock at the start time").
- **Day view**: clicking a past or off-shift time shows a message instead of opening a form that can only fail; the legend and the "still booked" count no longer look like buttons; "Today" only appears when you are on another day ("Back to today").

**Phone entry (developer: "should be easy to type maybe we can try automatic format"):** new `components/PhoneInput.jsx` with a fixed `+91`, automatic "90000 00009" spacing, digits only (a pasted `+91…` is cleaned), a 10/10 counter, Save disabled until 10 digits, a plain warning when a number is not a test number, and a "Use a test number" button that fills the next free `90000 00xxx`. Used in Add customer and in the booking form's new "Add a new customer" option. The real-looking number typed during the developer's test was refused and was not recorded anywhere.

**Time format (developer: "i want both time formats 24-hrs and also 12 hrs"):** a "12 h / 24 h" switch in the page header and on the stylist phone page changes every time shown (day view, cards, panels, Needs action, summary lists, WhatsApp replies). Time pickers always show both formats, the chosen one first ("1:15 PM · 13:15"), and times already past are greyed out. Stored times stay 24-hour; the choice is remembered in this browser only (`localStorage`, with a safe fallback to 24 h).

**Roles and branches (decisions R-1, S-1):** East (Mon–Sat 09:00–19:00) and West (Tue–Sun 10:00–20:00) added with BM-East, BM-West, ST4, ST5 and five fictional bookings (E01–E03, W01–W02). Branch managers now also open "Staff & services", where they see only their branch's staff and the services read-only. `npm run check` grew to 22 checks (AI run: 22/22); the PRD §30.8 numbers for North, Central and South still match.

The developer has not yet confirmed which buttons they meant. If other buttons still don't respond, they need to name them.
