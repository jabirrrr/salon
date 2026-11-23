# Milestone 6 — Open issues and questions

| # | Item | Who | Status |
|---|---|---|---|
| Q-1 | **Nothing has been run.** All results NOT RUN | Coordinator, then developer | Open |
| Q-2 | Razeen to confirm STY-1 (stylist changes a booking state — reverses PRD §13 / US-15 for Complete) and BRK-1 (new requirement, beyond SCH-1) | Developer → Razeen | Open |
| Q-3 | BRK-1 does not say whether **owner / branch manager / receptionist** may add or withdraw a break for a stylist, or only the stylist | Developer | Open |
| Q-4 | Security test IDOR-2 says "stylists cannot change bookings, even their own" — must be narrowed to allow only Complete of own started bookings, not removed | Security | Open |
| Q-5 | Is the 90-minute limit per **day** or per **shift**? BRK-1 says "per stylist per day"; the developer's words were "for a shift". Same thing today (one shift per day per stylist), different if a stylist ever has two shifts in a day | Developer | Noted |
| Q-6 | Folder number 06 was the roadmap's *Online + WhatsApp* milestone (cut by SCH-1); renumber that one if it is planned later | Developer | Noted |
| Q-7 | Automated test names unknown when this folder was written; fill them into `test.md` *Notes* after merge | QA / coordinator | Open |
