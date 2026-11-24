# Evening demo checklist (manual test on the real app)

| Field | Value |
|---|---|
| For | The developer, evening of 2026-11-23, after the coordinator has merged all branches into `main` |
| Written by | QA & docs session (AI). **Nothing in this file has been run.** Every *Actual* and *Result* cell is blank on purpose |
| Data | Fictional seed only (PRD §30 + S-1 + C-PHONE + DATA-1). Phones +91-90000-00xxx |
| Demo clock | **Sunday 29 Nov 2026, 18:00 IST** (`APP_CLOCK` in `.env`). Every "past / future / late" below depends on it |
| Maps to | Manual rows in `project-docs/milestone-03-…/test.md` (M3-M…), `milestone-04-…` (M4-M…), `milestone-05-…` (M5-M…) |

**How to fill it in:** write what you actually saw in *Actual* and `PASS` / `FAIL` / `SKIPPED` in *Result*. If a step fails, write the error text exactly and carry on — do not fix anything mid-run. When done, save a copy as `project-docs/milestone-03-booking-day-view/evidence-evening-checklist-2026-11-23-developer.md` with your name at the top. Screenshots are welcome but optional.

**Order matters:** section 5 (weekly summary) must be checked on a **fresh seed before** sections 2–4 change any booking. That is why it comes second.

---

## 0. Set-up
| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 0.1 | In `salon-app/`, check `.env` exists (do **not** open or paste it anywhere) and `APP_CLOCK` is set | File exists | | |
| 0.2 | `npm run reset` (wipes `salon_dev` and loads the fictional seed) | Ends without an error | | |
| 0.3 | `npm run dev` (server). In a second terminal, `cd client` then `npm run dev` (screens). If the Frontend session's `client/README.md` says otherwise, follow it | Server says it is listening (port 3000); Vite shows `http://localhost:5173` | | |
| 0.4 | Open `http://localhost:5173` | Sign-in page | | |

Every demo account uses the test password `DEMO_PASSWORD` in `salon-app/src/db/seed.js`.

## 1. Sign in per role (M3-M1, M3-M2)
| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 1.1 | Sign in as **O1** `owner@demo-salon.example` | *Note (2026-11-24, DASH-1): owner and branch managers now land on the **Dashboard** first (checked in §11); open the menu for the rest.* Home with all five Demo branches (North, Central, South, East, West); menu includes Summary, Hours, Stylists, Customers, Needs action | | |
| 1.2 | Sign out; sign in as **BM-Central** `bm.central@demo-salon.example` | Only Central; Summary visible for Central | | |
| 1.3 | Sign out; sign in as **R-Central** `desk.central@demo-salon.example` | Only Central day view; **no Summary** in the menu | | |
| 1.4 | Sign out; sign in as **ST1** `st1@demo-salon.example` | Phone-style "My schedule" page, no desk menu | | |
| 1.5 | Sign out; sign in as **R-Empty** `desk.empty@demo-salon.example` | A clear "you have no branch yet" message; no bookings, no customers shown; no error page | | |
| 1.6 | Sign out; sign in as **X-Owner** `owner@other-salon.example` | Only **X-Main**; one booking X01 (26 Nov 12:00); none of North/Central/South/East/West, Asha, Ravi or Karthik appear anywhere | | |
| 1.7 | Sign out; sign in as **BM-North** `bm.north@demo-salon.example`; type the Central day-view address in the browser bar | Access denied page (403), not Central's bookings | | |
| 1.8 | Try a wrong password once | "Email or password is wrong" style message; no hint which one | | |

## 5. Weekly summary on the fresh seed (M5-M1, M5-M2, M5-M4) — do this before section 2
Sign in as **O1**, open **Summary**, week **23–29 Nov 2026**. Compare with PRD §30.8 (`day-03/docs/prd/salon-mvp-prd-v1.md`).

| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 5.1a | North row | Still booked 0 · Completed 3 · Cancelled late 0 · not late 0 · salon 0 · No-show 1 · Rescheduled 0 · Total 4 · Desk 2 / WhatsApp 2 · ₹1,200 | | |
| 5.1b | Central row | Still booked **1** · Completed **6** · late 2 · not late 1 · salon 2 · No-show 1 · Rescheduled 3 · Total 16 · Desk 13 / WhatsApp 3 · ₹4,200 | | |
| 5.1c | South row | 0 · 1 · 0 · 0 · 0 · 0 · 0 · Total 1 · Desk 1 / 0 · ₹400 | | |
| 5.1d | East and West rows (not in the PRD; QA's hand count from the seed) | East: Completed 2, Total 2, Desk 1 / WhatsApp 1, ₹2,200 · West: Completed 1, Total 1, Desk 1 / 0, ₹400 | | |
| 5.2 | Read the money label; press Ctrl+F and search "revenue" | Label says **"Booked value (not collected)"**; "revenue" not found | | |
| 5.3 | Sign in as R-Central; type the summary address in the browser bar | Not in the menu; access denied | | |

*If Central shows Still booked 0 / Completed 7, booking A16 was already completed — the database was not freshly reset. Write that down and re-run 0.2.*

## 2. Booking on the day view (M3-M3 – M3-M5, M5-M3)
Sign in as **R-Central**. Central, **Wednesday 2 Dec 2026**.

| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 2.1 | Book **Haircut, ST1, 11:00, Asha** | Saved; shows at 11:00–11:45 in ST1's column, marked Desk. Press F5: still there | | |
| 2.2 | **Clash:** book Haircut, ST1, **11:30, Ravi** | Refused with a plain "stylist is busy" message (`STAFF_CONFLICT`); nothing new on the day view | | |
| 2.3 | **Closed day:** try any booking at Central on **Tue 1 Dec** | Refused: branch closed ("Diwali (test label)") | | |
| 2.4 | **Free-slot list:** open the booking form, Haircut, look at the suggested free times | Only times, stylist labels and branch; **no other customer's name or phone** | | |
| 2.5 | **Past time:** try Sun 29 Nov 17:45 | Refused: start is in the past | | |
| 2.6 | (Optional, NFR-07) Time a walk-in: phone lookup → free slot → booked | ≤ 60 seconds | | |

## 3. Cancel, move, no-show, complete (M4-M1 – M4-M4)
Sign in as **O1**.

| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 3.1 | **Cancel, late:** book South, **Mon 30 Nov 11:00**, ST3, Haircut, Ravi; then cancel it (reason: customer) | Shown as cancelled **late** (less than 24 h before); still visible, not deleted | | |
| 3.2 | **Cancel, not late:** book South, **Thu 3 Dec 12:00**, ST3, Haircut, Karthik; cancel (customer) | Cancelled, **not late** | | |
| 3.3 | **Move:** book Central **Sat 5 Dec 12:00**, ST1, Haircut, Karthik; move it to **12:15** | Old booking shown as "rescheduled", new one at 12:15 linked to it; the history shows both steps | | |
| 3.4 | **Too early:** on the 12:15 booking, try **No-show** and **Complete** | Both refused ("too early") — the booking has not started | | |
| 3.5 | **Complete after the end:** Central, Sun 29 Nov, **A16** (17:00, ST2, Ravi) → Complete | Allowed (it ended 17:45, before 18:00); now shown completed | | |
| 3.6 | Try to cancel a completed booking (A16) | Refused (invalid change of state) | | |

## 4. Closures, absences and Needs action (M4-M5, M4-M6, M4-M8)
| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 4.0 | As **BM-Central**, open **Needs action** before adding anything | Already lists **B01** (11:00) and **B02** (12:00, marked WhatsApp) on Tue 1 Dec — the seed's Diwali closure (M4 issue Q-7) | | |
| 4.1 | **Closure → Needs action:** as BM-Central add a closure "Staff training (test label)" on Central **Wed 2 Dec** | Saved; the screen says how many bookings are affected; the 11:00 Asha booking from 2.1 **stays booked** and now appears under Needs action | | |
| 4.2 | **Absence for a shared stylist (decision R-1a):** as **O1** book Central **Fri 4 Dec 12:00**, ST2, Haircut, Asha. Sign in as **BM-North**, record **ST2 absent on Fri 4 Dec** (reason: sick) | **Before saving**, a warning names **Central** and says **1** booking there will need action; after saving, as BM-Central the 4 Dec 12:00 booking appears in Central's Needs action and is still booked | | |
| 4.3 | As **BM-North**, try to add a closure for **Central** | Not offered, or refused | | |

## 6. Phone input (M3-M6, M4-M7)
Sign in as **R-Central**, open **Customers → New customer**.

| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 6.1 | Name Meena, type `9000000020` | The box shows a fixed **+91** and spaces itself: `+91 90000 00020`; saved | | |
| 6.2 | Type a number outside the test range, e.g. `98765 43210` | Refused: only test numbers allowed | | |
| 6.3 | Type Karthik's number `90000 00003` for a new name | Refused as a duplicate; the message names **Karthik** | | |

## 7. 12-hour / 24-hour switch (M3-M7)
| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 7.1 | Switch to **12 h** | Day view, booking form, appointment panel show e.g. "2:00 PM" | | |
| 7.2 | Switch to **24 h** | Same places show "14:00" | | |
| 7.3 | Book something while in 12 h mode, then switch to 24 h | Saved at the same time (no 12-hour shift) | | |

## 8. Stylist phone page (M5-M5)
In the browser, turn on the phone view (F12 → device toolbar → 375 px wide).

| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 8.1 | Sign in as **ST2** | Own bookings only, at **North** (Tue–Thu) and **Central** (Fri–Sun); nobody else's column | | |
| 8.2 | Open every booking on the page | Customer first names and services only; **no customer phone numbers anywhere**; **no prices** | | |
| 8.3 | Look for any phone number at all | Write down whether the **branch** number (+91 90000 001xx) appears — allowed or not is open question M5 Q-5 | | |
| 8.4 | Try to change a booking | No buttons to book, cancel or move | | |
| 8.5 | Page fits 375 px | No sideways scrolling | | |

## 9. Finish
| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 9.1 | Save this filled file as evidence (see top), with your name and the time | Saved | | |
| 9.2 | Paste the `npm test` output from `salon-app/` into `project-docs/milestone-03-booking-day-view/evidence-npm-test-2026-11-23-developer.txt` | Saved | | |

## 10. Stylist Complete and breaks (decisions STY-1, BRK-1 · `project-docs/milestone-06-stylist-completion-breaks/`, M6-M1 – M6-M6)
Added later on 2026-11-23 for the new feature. **Start with a fresh seed:** stop the server, run `npm run reset` again (step 0.2; it also applies migration 003 for breaks), start the server again. Without the reset, sections 3–4 have already completed A16 and closed Central on Wed 2 Dec, and the steps below give the wrong answer. Demo clock: **Sun 29 Nov 2026, 18:00**.

| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 10.1 | Sign in as **ST2** (ST1 has no started, still-booked booking in the seed; ST2 has **A16**, Central, today 17:00–17:45, Ravi). Open A16, write a style note for Ravi, press **Save** | Note saved; still shows after a page refresh | | |
| 10.2 | On A16 press **Mark as completed** | A16 shows Completed; as R-Central the desk day view shows it completed too | | |
| 10.3 | Sign in as **ST1**; look at a booking later in the week (or any not-yet-started one) | **No** Mark as completed button (not started yet); no Cancel / No-show / Move buttons anywhere | | |
| 10.4 | As **ST1**, report a **30-minute break on Wed 2 Dec at 13:00** | Saved; listed on ST1's page as 13:00–13:30 | | |
| 10.5 | Sign in as **R-Central**, open Central's day view for Wed 2 Dec | A **Break** block 13:00–13:30 in ST1's column | | |
| 10.6 | As R-Central, book **ST1 at 13:15** that day (Haircut, any customer) | Refused: stylist is **on a break** (`STAFF_ON_BREAK`); nothing saved | | |
| 10.7 | As **ST1**, report more breaks on Wed 2 Dec so the total is over 90 minutes (e.g. 15:30 for 45 min and 17:00 for 30 min → 105 min) | Each is saved (not blocked); ST1's page shows a red **"over the 90-minute limit"** warning | | |
| 10.8 | Sign in as **O1**, then as **BM-Central**; open **Stylists** | ST1's card shows **Over 90 min** for both | | |
| 10.9 | Sign in as **R-Central**; open Stylists (if the menu offers it) | **No** "Over 90 min" shown to the receptionist | | |
| 10.10 | As **R-Central**, book **ST1 on Thu 3 Dec at 15:00** (Haircut, Asha). Then as **ST1**, report a break **Thu 3 Dec 15:00 for 30 min** | Break saved; the 15:00 booking is **not** cancelled or moved | | |
| 10.11 | As **BM-Central**, open **Needs action** | The Thu 3 Dec 15:00 booking is listed, with a reason saying the stylist is on a break | | |

## 11. Dashboard for owner and branch managers (decision DASH-1, CH-019)
Added 2026-11-24. **Start with a fresh seed** (stop the server, `npm run reset`, start it again): sections 2–4 and 10 change bookings and breaks, and the numbers below assume the seed as it loads. Demo clock: **Sun 29 Nov 2026, 18:00**. The Dashboard works its numbers out in the browser, so every tile is checked against another screen (risk RK-29).

| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 11.1 | Sign in as **O1** | Lands on the **Dashboard** (not a day view) | | |
| 11.2 | Read the **today** tile(s) and open each branch's day view for Sun 29 Nov | Same bookings in both places. QA's hand count from the seed: **Central 3** (A15 10:00 completed, A12 12:00 completed, A16 17:00 still booked); North, South, East, West 0 | | |
| 11.3 | Read **who is on shift / on a break** today | Matches Stylists / day view. Seed: on shift Sunday = ST1 and ST2 (Central), ST3 (South), ST5 (West); ST4 (East, closed Sundays) not on shift; no breaks in the seed | | |
| 11.4 | Read the **Needs action preview**; open Needs action | Same items. Seed: **B01** (11:00) and **B02** (12:00, WhatsApp) on Tue 1 Dec, Central closed for "Diwali (test label)" | | |
| 11.5 | Read **next-up bookings** and the **7-day strip**; compare with the day views for the same days | Same bookings and counts. If the strip covers Mon 30 Nov–Sun 6 Dec, QA's hand count is: Tue 1 Dec **3** (B01, B02 Central; W02 West), Wed 2 Dec **1** (E03 East), the other days 0 | | |
| 11.6 | Read the money label; press Ctrl+F and search "revenue" | Label says **"Booked value (not collected)"**; "revenue" not found; no customer phone numbers anywhere on the page | | |
| 11.7 | Look at the **breaks** area and the **Over 90 min** flag | Fresh seed has no breaks: the area shows none and no flag. The flag can't be reached today at 18:00 (at most 60 min of shift left), so check it after section 10's step 10.7: write down whether the Dashboard shows ST1's Wed 2 Dec breaks and "Over 90 min" (owner/BM only) | | |
| 11.8 | Sign out; sign in as **BM-Central** | Lands on the Dashboard; **only Central** in every tile (no North, South, East or West bookings) | | |
| 11.9 | Sign in as **R-Central**, type `/dashboard` in the address bar; then as **ST1** do the same | Both refused (access denied page or sent to their own home); no Dashboard numbers shown | | |
| 11.10 | As O1, phone view 375 px (F12 → device toolbar) | Dashboard readable, no sideways scrolling | | |
| 11.11 | Switch **12 h** then **24 h** | Every time on the Dashboard changes format (e.g. 5:00 PM ↔ 17:00) | | |

## 12. Stylist photos — SAMPLE IMAGES ONLY (decision PHO-1, CH-020, `project-docs/photos-safety.md`)
Added 2026-11-24. **Use only sample images: an illustration or a picture with no person in it. Never a photo of a real person or a face.** Prepare three files first: a small sample image (JPEG, PNG or WebP, under 2 MB), a sample image **over 2 MB**, and a file that is not an image (for example a `.txt` file). Demo clock: **Sun 29 Nov 2026, 18:00**. In the seed only **Karthik (C3)** has photo consent; Asha (C1) and Ravi (C2) do not.

| # | Step | Expected | Actual | Result |
|---|---|---|---|---|
| 12.1 | Sign in as **ST1**, open **A15** (Central, Sun 29 Nov 10:00, Karthik, completed) | An "Add photo" option is offered (customer has consent; booking is completed) | | |
| 12.2 | Add the small **sample image** | Saved; a thumbnail appears on the booking | | |
| 12.3 | **Remove / withdraw** the photo | Thumbnail disappears. Write down what the screen says (hidden or deleted) — PRD BR-078 expects hidden and kept | | |
| 12.4 | Open **A01** (Central, Tue 24 Nov 11:00, Asha, completed) | Shows **"No photo consent"**; no way to upload | | |
| 12.5 | On A15, try the **non-image file** | Refused with plain words (only JPEG, PNG or WebP); nothing saved | | |
| 12.6 | On A15, try the **over-2 MB** sample image | Refused with plain words (2 MB limit); nothing saved | | |
| 12.7 | On A15, add the small sample image again (so one photo exists). Sign in as **O1**, open the **Dashboard** | A **"Recent styles"** strip shows the photo | | |
| 12.8 | Sign in as **BM-Central**, open the Dashboard | "Recent styles" shows the Central photo | | |
| 12.9 | As O1, open the photo in its own tab and copy its address (`…/api/photos/<id>`). Sign in as **R-Central**: look at A15, the Dashboard and Customers; then paste the photo address in the address bar | No photo anywhere for the receptionist; the pasted address is refused (403 or not found), the image does not open | | |
| 12.10 | In a terminal at the project folder run `git status` | Nothing listed under `salon-app/uploads/` (photo files are git-ignored) | | |

**Not covered tonight (cut by SCH-1):** WhatsApp door, online deploy, feedback/ratings/photos, staff and service editing, "tomorrow" suggestions.
