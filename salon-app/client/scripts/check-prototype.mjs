// Milestone 1 self-check: the prototype's seed and rules must reproduce the PRD's hand-calculated
// numbers (PRD §30.8) and the worked examples of §9.2. Run: npm run check
import * as seed from "../src/data/seed.js";
import { weeklySummary } from "../src/lib/summary.js";
import { checkBooking, needsAction, findSlots } from "../src/lib/rules.js";
import { isFakePhone, stamp } from "../src/lib/time.js";
import { laneLayout } from "../src/lib/lanes.js";

const db = {
  orgs: seed.ORGS, branches: seed.BRANCHES, users: seed.USERS, shifts: seed.SHIFTS, services: seed.SERVICES,
  customers: seed.CUSTOMERS, absences: seed.ABSENCES, closures: seed.CLOSURES, appointments: seed.APPOINTMENTS,
};
const user = (id) => seed.USERS.find((u) => u.id === id);
let pass = 0, fail = 0;
const check = (name, ok, info = "") => {
  ok ? pass++ : fail++;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${ok || !info ? "" : `  -> ${info}`}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 1. Weekly summary equals PRD §30.8
const expected = {
  north: { stillBooked: 0, completed: 3, cancelledLate: 0, cancelledNotLate: 0, cancelledSalon: 0, noShow: 1, rescheduled: 0, total: 4, desk: 2, whatsapp: 2, bookedValue: 1200 },
  central: { stillBooked: 1, completed: 6, cancelledLate: 2, cancelledNotLate: 1, cancelledSalon: 2, noShow: 1, rescheduled: 3, total: 16, desk: 13, whatsapp: 3, bookedValue: 4200 },
  south: { stillBooked: 0, completed: 1, cancelledLate: 0, cancelledNotLate: 0, cancelledSalon: 0, noShow: 0, rescheduled: 0, total: 1, desk: 1, whatsapp: 0, bookedValue: 400 },
};
for (const [b, exp] of Object.entries(expected)) {
  const got = weeklySummary(db, b, "2026-11-23");
  const picked = Object.fromEntries(Object.keys(exp).map((k) => [k, got[k]]));
  check(`Weekly summary ${b} matches PRD §30.8`, same(picked, exp), JSON.stringify(picked));
}
const c = weeklySummary(db, "central", "2026-11-23");
check("Central rating 4.5 from 2 (PRD §30.8)", c.ratingAvg === 4.5 && c.ratingCount === 2);

// 2. Needs action: B01 and B02 because of the Diwali (test label) closure
const na = needsAction(db, ["north", "central", "south"]).map((n) => n.appt.id);
check("Needs action lists exactly B01 and B02", same(na, ["B01", "B02"]), na.join(","));

// 3. Worked examples of PRD §9.2 that fit the prototype clock (Sun 29 Nov 18:00)
const base = { org: "demo", service: "haircut", customer: "C1", door: "desk" };
const code = (u, r) => checkBooking(db, user(u), { ...base, ...r }).code ?? "OK";
check("R-Central at North -> 403", code("R-Central", { branch: "north", stylist: "ST2", date: "2026-12-01", start: "11:00" }) === "FORBIDDEN");
check("Central Tue 1 Dec -> BRANCH_CLOSED", code("O1", { branch: "central", stylist: "ST1", date: "2026-12-01", start: "14:00" }) === "BRANCH_CLOSED");
check("Hair colour 19:00 South ends at closing -> OK", code("O1", { branch: "south", stylist: "ST3", date: "2026-12-02", start: "19:00", service: "colour" }) === "OK");
check("Hair colour 19:30 South -> OUTSIDE_BRANCH_HOURS", code("O1", { branch: "south", stylist: "ST3", date: "2026-12-02", start: "19:30", service: "colour" }) === "OUTSIDE_BRANCH_HOURS");
check("Desk booking in the past -> START_IN_PAST", code("O1", { branch: "central", stylist: "ST2", date: "2026-11-29", start: "17:45" }) === "START_IN_PAST");
check("ST2 at Central on a Wednesday -> STAFF_NOT_ON_SHIFT_AT_BRANCH", code("O1", { branch: "central", stylist: "ST2", date: "2026-12-02", start: "11:00" }) === "STAFF_NOT_ON_SHIFT_AT_BRANCH");
check("WhatsApp bridal makeup -> SERVICE_NOT_ON_WHATSAPP",
  checkBooking(db, null, { ...base, door: "whatsapp", service: "bridal", branch: "south", stylist: "ST3", date: "2026-12-02", start: "12:00" }).code === "SERVICE_NOT_ON_WHATSAPP");
check("WhatsApp 20 minutes ahead -> OUTSIDE_BOOKING_WINDOW",
  checkBooking(db, null, { ...base, door: "whatsapp", branch: "south", stylist: "ST3", date: "2026-11-29", start: "18:15" }).code === "OUTSIDE_BOOKING_WINDOW");
// Stylist conflict across branches: ST2 booked at North, then the same time elsewhere is refused
const db2 = { ...db, appointments: [...db.appointments, { id: "T1", org: "demo", branch: "north", date: "2026-12-02", start: "11:00", stylist: "ST2", customer: "C2", service: "haircut", state: "booked" }] };
check("Overlap for one stylist -> STAFF_CONFLICT", checkBooking(db2, user("O1"), { ...base, branch: "north", stylist: "ST2", date: "2026-12-02", start: "11:30" }).code === "STAFF_CONFLICT");
check("Back-to-back is fine ([) ranges)", checkBooking(db2, user("O1"), { ...base, branch: "north", stylist: "ST2", date: "2026-12-02", start: "11:45" }).ok);

// 4. Five demo branches and branch-manager scope (decisions S-1, R-1)
check("Demo Salon has 5 branches", seed.BRANCHES.filter((b) => b.org === "demo").length === 5);
check("BM-East may book at East, not at Central",
  code("BM-East", { branch: "east", stylist: "ST4", date: "2026-12-02", start: "14:00" }) === "OK" &&
  code("BM-East", { branch: "central", stylist: "ST1", date: "2026-12-02", start: "14:00" }) === "FORBIDDEN");
check("East is closed on Sundays -> BRANCH_CLOSED", code("O1", { branch: "east", stylist: "ST4", date: "2026-12-06", start: "11:00" }) === "BRANCH_CLOSED");
check("New East/West rows don't overlap for any customer",
  ["E01", "E02", "E03", "W01", "W02"].every((id) => {
    const x = seed.APPOINTMENTS.find((r) => r.id === id);
    return checkBooking({ ...db, appointments: db.appointments.filter((r) => r.id !== id) }, null,
      { org: "demo", branch: x.branch, stylist: x.stylist, service: x.service, customer: x.customer, date: x.date, start: x.start, door: "desk" }).code !== "CUSTOMER_CONFLICT";
  }));

// 5. Audit 2026-11-20 fixes (K2, U1, U2, U3, U4) stay fixed
import { readFileSync } from "node:fs";
import { canTransition, suggestSlots } from "../src/lib/rules.js";
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
// K2 moved to the server (2026-11-23): the screens no longer make ids; the database does, so a new
// id can't clash with a seed id. Check that the store takes the id from the server's answer.
check("K2: the screens never make ids; new booking ids come from the server",
  !src("store.jsx").includes("nextId") && src("store.jsx").includes("appt: { id: r.data.id }"));
const at1730 = { id: "T", org: "demo", branch: "central", date: "2026-11-29", start: "17:30", stylist: "ST2", customer: "C3", service: "haircut", state: "booked" };
check("U1: 'completed' refused before the end (17:30-18:15 at 18:00) -> TOO_EARLY_TO_COMPLETE",
  canTransition(db, at1730, "complete").code === "TOO_EARLY_TO_COMPLETE" && canTransition(db, at1730, "no_show").ok);
check("U1: 'completed' allowed after the end (A16 17:00-17:45 at 18:00)",
  canTransition(db, seed.APPOINTMENTS.find((x) => x.id === "A16"), "complete").ok);
// U2 (WhatsApp demo, 2026-12-02): the demo page has no bot of its own; every message goes to the real bot on the server
// (which keeps the OQ-9 / W-31 cancel rule, server tests), so the page and real WhatsApp can't drift apart.
check("U2: WhatsApp demo uses the server's bot only (no booking rules on the page)",
  src("pages/WhatsApp.jsx").includes("/whatsapp-demo/${n}/send") && !src("pages/WhatsApp.jsx").includes("lib/rules.js")
  && !src("pages/WhatsApp.jsx").includes('step: "cancel"'));
check("C-PHONE: every branch has its own fake phone number (+91-90000-001xx)",
  seed.BRANCHES.every((b) => isFakePhone(b.phone)) && new Set(seed.BRANCHES.map((b) => b.phone)).size === seed.BRANCHES.length
  && seed.BRANCHES.every((b) => !seed.CUSTOMERS.some((c) => c.phone === b.phone)));
// U3: the old address /whatsapp opens the real chats (takeover, 2026-12-01); the WhatsApp demo (2026-12-02) has its own
// address, for the owner and branch managers only (the server refuses everyone else too, test 27).
// DEMO-TAG (QA 2026-12-04): the "Demo" tag shows only for customers made on the WhatsApp demo page; real customers
// have no demo flag, so the tag must not default to shown.
// D9-03 (2026-12-13): Needs action "Cancel" asks "Yes, cancel" first; the button never cancels in one click
check("D9-03: Needs action Cancel asks first (Keep booking / Yes, cancel), never cancels in one click",
  src("pages/NeedsAction.jsx").includes("onClick={() => setAsking(appt.id)}>Cancel</Button>")
  && src("pages/NeedsAction.jsx").includes(">Yes, cancel</Button>") && src("pages/NeedsAction.jsx").includes(">Keep booking</Button>")
  && !/onClick=\{\(\) => cancel\(appt\.id\)\}>Cancel</.test(src("pages/NeedsAction.jsx")));
check("DEMO-TAG: the Demo tag is hidden unless the customer is a demo customer",
  !src("components/ui.jsx").includes("DemoTag({ show = true })") && /export function DemoTag\(\{ show \}\)/.test(src("components/ui.jsx")));
check("U3: /whatsapp opens WhatsApp chats; chats for desk roles; WhatsApp demo at /whatsapp-demo for owner and managers only",
  src("App.jsx").includes('<Route path="/whatsapp" element={<Navigate to="/chats" replace />} />')
  && /to: "\/chats".*roles: \["owner", "gm", "manager", "receptionist"\]/.test(src("components/Shell.jsx"))
  && /to: "\/whatsapp-demo".*roles: \["owner", "gm", "manager"\] \}/.test(src("components/Shell.jsx"))
  && src("App.jsx").includes('"/whatsapp-demo": WhatsAppDemo'));
const any = suggestSlots(db, { org: "demo", preferred: null, service: "haircut", customer: "C2" });
const perStylist = Object.values(any.reduce((m, x) => ({ ...m, [x.stylist]: (m[x.stylist] ?? 0) + 1 }), {}));
check("U4: at most 5 suggestions and at most 2 per stylist (PRD §9.5 rule 3)",
  any.length > 0 && any.length <= 5 && perStylist.every((n) => n <= 2), JSON.stringify(any.map((x) => `${x.branch} ${x.stylist} ${x.date} ${x.start}`)));
const pairs = any.filter((x, i) => any.some((y, j) => j !== i && y.stylist === x.stylist && y.branch === x.branch));
check("U4: a stylist's second slot is back-to-back (first + service length)",
  pairs.length === 0 || pairs.some((x) => pairs.some((y) => y.stylist === x.stylist && y.date === x.date && y.start === `${String(Math.floor((+x.start.slice(0, 2) * 60 + +x.start.slice(3) + 45) / 60)).padStart(2, "0")}:${String((+x.start.slice(3) + 45) % 60).padStart(2, "0")}`)));
const north = suggestSlots(db, { org: "demo", preferred: "north", service: "haircut", customer: "C2" });
check("U4: preferred branch with nothing in 2 hours (North, closed on Sunday) is not listed first",
  north.length > 0 && north[0].branch !== "north", north.map((x) => x.branch).join(","));
check("U4: every suggestion passes the booking rules for WhatsApp",
  [...any, ...north].every((x) => checkBooking(db, null, x).ok));

// 7. BRK-1 breaks and STY-1 stylist complete (2026-11-23)
const { needsAction: na2, canStylistComplete } = await import("../src/lib/rules.js");
const BR = { id: "BR-T", stylist: "ST1", branch: "central", date: "2026-12-02", start: "13:00", minutes: 30 };
const dbB = { ...db, breaks: [BR] };
const at = (start, extra = {}) => checkBooking(dbB, user("O1"), { ...base, branch: "central", stylist: "ST1", date: "2026-12-02", start, ...extra }).code ?? "OK";
check("BRK-1: booking inside a break -> STAFF_ON_BREAK", at("13:00") === "STAFF_ON_BREAK" && at("13:15") === "STAFF_ON_BREAK");
check("BRK-1: booking running into a break -> STAFF_ON_BREAK (12:30 haircut ends 13:15)", at("12:30") === "STAFF_ON_BREAK");
check("BRK-1: booking right before / right after a break is fine", at("12:15") === "OK" && at("13:30") === "OK", `${at("12:15")} ${at("13:30")}`);
const clash = { id: "T-BRK", org: "demo", branch: "central", date: "2026-12-02", start: "13:00", stylist: "ST1", customer: "C2", service: "haircut", state: "booked" };
const dbC = { ...dbB, appointments: [...db.appointments, clash] };
check("BRK-1: break is checked after shift and before stylist overlap (same order as the server)",
  checkBooking(dbC, user("O1"), { ...base, branch: "central", stylist: "ST1", date: "2026-12-02", start: "13:00" }).code === "STAFF_ON_BREAK"
  && checkBooking({ ...dbB, breaks: [{ ...BR, start: "18:30" }] }, user("O1"), { ...base, branch: "central", stylist: "ST1", date: "2026-12-02", start: "18:30" }).code === "STAFF_NOT_ON_SHIFT_AT_BRANCH");
check("BRK-1: slot search skips the break", findSlots(dbB, user("O1"), { org: "demo", branches: ["central"], service: "haircut", stylist: "ST1", fromDate: "2026-12-02", days: 1, limit: 40 })
  .every((x) => !["12:30", "12:45", "13:00", "13:15"].includes(x.start)));
check("BRK-1: no 'breaks' in the data (older server) means no break rule", checkBooking(db, user("O1"), { ...base, branch: "central", stylist: "ST1", date: "2026-12-02", start: "13:00" }).ok);
check("BRK-1: a future booking overlapping a break is in Needs action as 'ST1 is on a break'",
  na2(dbC, ["central"]).some((n) => n.appt.id === "T-BRK" && n.reason === "ST1 is on a break"));
const started = { id: "T-ST", org: "demo", branch: "central", date: "2026-11-29", start: "17:45", stylist: "ST2", customer: "C3", service: "haircut", state: "booked" };
check("STY-1: stylist completes own booking once started (before its end); not someone else's; not before start",
  canStylistComplete(started, "ST2").ok && !canStylistComplete(started, "ST1").ok
  && canStylistComplete({ ...started, date: "2026-12-02" }, "ST2").code === "TOO_EARLY_TO_COMPLETE"
  && canTransition(db, started, "complete").code === "TOO_EARLY_TO_COMPLETE");

// 8. Dashboard (owner / BM, 2026-11-24): pure logic in lib/dashboard.js at the demo clock (Sun 29 Nov 18:00)
const D = await import("../src/lib/dashboard.js");
const ALL = ["north", "central", "south", "east", "west"];
const NOWC = seed.NOW;
const dbN = { ...db, breaks: [] };
check("Dashboard: today's counts (all branches): 3 bookings, 0 still to come, 2 completed, 2 need action, ₹1,200",
  same(D.todayCounts(dbN, ALL, NOWC), { bookingsToday: 3, stillToCome: 0, completed: 2, needsAction: 2, bookedValue: 1200,
    collected: 0, collectedOnline: 0, collectedDesk: 0, paidCount: 0 }), JSON.stringify(D.todayCounts(dbN, ALL, NOWC)));
// 019 (PAY-1): "Collected today" counts only payments RECORDED today at my branches, never booked value (K5)
{
  const paidDb = { ...dbN, appointments: dbN.appointments.map((x, i) => (i === 0 ? { ...x, paid: { amount: 450, method: "online", at: `${NOWC.date}T17:10` } }
    : i === 1 ? { ...x, paid: { amount: 300, method: "cash", at: `${NOWC.date}T17:20` } } : i === 2 ? { ...x, paid: { amount: 999, method: "card", at: "2026-11-28T12:00" } } : x)) };
  const mine = [paidDb.appointments[0].branch, paidDb.appointments[1].branch];
  const c = D.collectedOn(paidDb, ALL, NOWC.date);
  check("Payments: Collected today = online ₹450 + desk ₹300 (yesterday's ₹999 not counted); other branches left out",
    same(c, { collected: 750, collectedOnline: 450, collectedDesk: 300, paidCount: 2 })
      && D.collectedOn(paidDb, ALL.filter((b) => !mine.includes(b)), NOWC.date).collected === 0, JSON.stringify(c));
  check("Payments: the tile says 'Collected today', booked value still says 'not collected'",
    D.LABELS.collected === "Collected today" && D.LABELS.bookedValue === "Booked value (not collected)");
}
const cen = D.branchToday(dbN, "central", NOWC);
check("Dashboard: Central card: 2 completed, 1 still booked (A16), next is B01, ST1 and ST2 working",
  cen.completed === 2 && cen.stillBooked === 1 && cen.next?.id === "B01" && same(cen.stylists.map((s) => `${s.st}:${s.status}`), ["ST1:working", "ST2:working"]));
check("Dashboard: next up = W02, B01, B02, E03 (booked, from the clock on, in time order)",
  same(D.nextUp(dbN, ALL, NOWC).map((x) => x.id), ["W02", "B01", "B02", "E03"]));
check("Dashboard: stylists now at the clock: ST1, ST2, ST3, ST5 working; nobody on break or absent",
  same(D.staffNow(dbN, ALL, NOWC), { working: ["ST1", "ST2", "ST3", "ST5"], onBreak: [], absent: [] }));
const dbBk = { ...db, breaks: [
  { id: "K1", stylist: "ST1", branch: "central", date: "2026-11-29", start: "17:45", minutes: 30 },
  { id: "K2", stylist: "ST1", branch: "central", date: "2026-11-29", start: "12:00", minutes: 60 },
  { id: "K3", stylist: "ST2", branch: "central", date: "2026-11-29", start: "18:00", minutes: 15 },
] };
check("Dashboard: on-break detection at the clock (17:45+30 covers 18:00; a break starting at 18:00 counts; ended ones don't)",
  D.breakNow(dbBk, "ST1", NOWC)?.id === "K1" && D.breakNow(dbBk, "ST2", NOWC)?.id === "K3"
  && D.breakNow(dbBk, "ST1", { date: NOWC.date, time: "18:15" }) === null
  && same(D.staffNow(dbBk, ["central"], NOWC).onBreak, ["ST1", "ST2"]) && D.branchToday(dbBk, "central", NOWC).onBreakNow[0]?.until === "18:15");
check("Dashboard: over-90 flag only above 90 minutes (ST1 90 min = not over; +15 = over)",
  !D.overBreakLimit(dbBk, "ST1", NOWC.date)
  && D.overBreakLimit({ ...dbBk, breaks: [...dbBk.breaks, { id: "K4", stylist: "ST1", branch: "central", date: NOWC.date, start: "15:00", minutes: 15 }] }, "ST1", NOWC.date)
  && D.breaksToday(dbBk, ["central"], NOWC).map((b) => b.id).join() === "K2,K1,K3");
check("Dashboard: last 7 days ends on the clock date (all: 1,3,1,3,1,2,3; Central: 0,2,1,0,1,0,3)",
  same(D.last7Days(dbN, ALL, NOWC).map((d) => d.count), [1, 3, 1, 3, 1, 2, 3])
  && same(D.last7Days(dbN, ["central"], NOWC).map((d) => d.count), [0, 2, 1, 0, 1, 0, 3])
  && D.last7Days(dbN, ALL, NOWC)[6].date === NOWC.date && D.last7Days(dbN, ALL, NOWC)[0].date === "2026-11-23");
check("Dashboard table tabs: upcoming W02,B01,B02,E03; today A15,A12,A16; cancelled newest first from 7 days back",
  same(D.bookingRows(dbN, ALL, NOWC, "upcoming").map((x) => x.id), ["W02", "B01", "B02", "E03"])
  && same(D.bookingRows(dbN, ALL, NOWC, "today").map((x) => x.id), ["A15", "A12", "A16"])
  && D.bookingRows(dbN, ALL, NOWC, "cancelled").every((x, i, a) => x.state === "cancelled" && x.date >= "2026-11-23" && (i === 0 || `${a[i - 1].date}${a[i - 1].start}` >= `${x.date}${x.start}`)));
const by = D.last7ByState(dbN, ALL, NOWC);
check("Dashboard graph: per-day split by state; completed + booked equals the 7-day booking count; ends on the clock date",
  by.length === 7 && by[6].date === NOWC.date && same(by.map((d) => d.completed + d.booked), D.last7Days(dbN, ALL, NOWC).map((d) => d.count))
  && by[6].completed === 2 && by[6].booked === 1);
const stl = D.stylistsTodayList({ ...dbN, photos: [{ id: "p1", stylist: "ST2" }] }, ["central"], NOWC);
check("Dashboard 'Stylists today' (Central): ST1 working 1 booking next B01; ST2 working 2 bookings, nothing next, 1 photo",
  same(stl.map((x) => [x.stylist, x.status, x.bookingsToday, x.next?.id ?? null, x.photos]), [["ST1", "working", 1, "B01", 0], ["ST2", "working", 2, null, 1]])
  && D.stylistsTodayList(dbN, ALL, NOWC).length === 4);
check("Dashboard: no 'revenue' in any label or on the page; booked value says 'not collected'",
  !JSON.stringify(D.LABELS).toLowerCase().includes("revenue") && !src("pages/Dashboard.jsx").toLowerCase().includes("revenue")
  && D.LABELS.bookedValue === "Booked value (not collected)");
check("Dashboard: owner/general manager/manager only in the menu; stylists refused by address; no phone shown",
  src("components/Shell.jsx").includes('{ to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["owner", "gm", "manager"] }')
  && src("App.jsx").includes('<Route path="/dashboard" element={<Denied />} />') && !src("pages/Dashboard.jsx").includes("fmtPhone"));

// 9. PHO-1 style photos (demo, sample images only): file checks and who may add a photo
const P = await import("../src/lib/photos.js");
check("PHO-1: file check accepts JPEG/PNG/WebP up to 2 MB; refuses other types, empty and too-big files in plain words",
  P.checkPhotoFile({ type: "image/jpeg", size: 1000 }).ok && P.checkPhotoFile({ type: "image/webp", size: 2 * 1024 * 1024 }).ok
  && P.checkPhotoFile({ type: "image/gif", size: 10 }).code === "415" && P.checkPhotoFile({ type: "image/png", size: 2 * 1024 * 1024 + 1 }).code === "413"
  && P.checkPhotoFile({ type: "image/png", size: 0 }).code === "VALIDATION_FAILED" && !P.checkPhotoFile(null).ok
  && P.checkPhotoFile({ type: "image/png", size: 3 * 1048576 }).message.includes("2 MB"));
const nowS = stamp(seed.NOW.date, seed.NOW.time);
const a16 = seed.APPOINTMENTS.find((x) => x.id === "A16"); // ST2, Sun 29 Nov 17:00, booked, started
const consentOf = (cid) => seed.CUSTOMERS.find((c) => c.id === cid).photoConsent;
const dbP = (photos, consent) => ({ ...db, photos, customers: db.customers.map((c) => (c.id === a16.customer ? { ...c, photoConsent: consent } : c)) });
check("PHO-1: own started booking -> may add, with or without photo consent; someone else's -> 'not_mine'",
  P.canAddPhoto(dbP([], true), a16, "ST2", nowS).ok && P.canAddPhoto(dbP([], false), a16, "ST2", nowS).ok
  && P.canAddPhoto(dbP([], true), a16, "ST1", nowS).reason === "not_mine" && typeof consentOf(a16.customer) === "boolean");
check("PHO-1: not started -> 'not_started'; cancelled -> 'state'; 5 photos -> 'limit'",
  P.canAddPhoto(dbP([], true), { ...a16, date: "2026-12-02" }, "ST2", nowS).reason === "not_started"
  && P.canAddPhoto(dbP([], true), { ...a16, state: "cancelled" }, "ST2", nowS).reason === "state"
  && P.canAddPhoto(dbP([1, 2, 3, 4, 5].map((i) => ({ id: `p${i}`, appointment: "A16", date: "2026-11-29", time: "17:30" })), true), a16, "ST2", nowS).reason === "limit");
const ph = [1, 2, 3, 4, 5, 6, 7].map((i) => ({ id: `q${i}`, appointment: "A16", date: `2026-11-2${i}`, time: "12:00" }));
check("PHO-1: dashboard strip = newest 6 photos first; missing 'photos' (older server) = none; no 'revenue' in photo texts",
  same(P.recentPhotos({ photos: ph }).map((p) => p.id), ["q7", "q6", "q5", "q4", "q3", "q2"]) && P.recentPhotos({}).length === 0
  && !src("lib/photos.js").toLowerCase().includes("revenue"));

const tr = P.trendingStyles({
  customers: [
    { id: "c1", note: { text: "Fade haircut; Beard trim" } }, { id: "c2", note: { text: "Fade haircut" } },
    { id: "c3", note: { text: "Bob cut" } }, { id: "c4", note: { text: "Skin fade #1, scissor top 3 cm" } }, { id: "c5", note: null },
  ],
  photos: [{ id: "x1", customer: "c1", date: "2026-11-20", time: "10:00" }, { id: "x2", customer: "c2", date: "2026-11-25", time: "10:00" }, { id: "x3", customer: "c3", date: "2026-11-21", time: "10:00" }],
});
check("TPL-2: trending styles = templates counted per customer note, most first, each with the newest photo of a customer who has it; free-text notes and no-note customers don't count",
  same(tr.map((x) => [x.label, x.count, x.photo?.id ?? null]), [["Fade haircut", 2, "x2"], ["Bob cut", 1, "x3"]])
  && P.trendingStyles({}).length === 0 && P.trendingStyles({ customers: [{ id: "c", note: { text: "Bob cut" } }] })[0].photo === null);

const SU = await import("../src/lib/setup.js");
// 020 (sample menu): categories in page order with counts, "Other" last; combos read "A + B or C + D"; category and
// description go to the API only when the form has them ("" clears)
{
  const menu = [
    { id: "a", name: "Gold Facial", category: "Face care" }, { id: "b", name: "Classic Haircut", category: "Haircuts" },
    { id: "c", name: "Beard Design", category: "Beard and shave" }, { id: "d", name: "Classic Shave", category: "Beard and shave" },
    { id: "e", name: "Bridal makeup", category: null }, { id: "f", name: "Zumba", category: "Extras" },
    { id: "g", name: "Groom Combo", category: "Combos", includes: [{ id: "b", group: 1 }, { id: "c", group: 2 }, { id: "d", group: 2 }, { id: "a", group: 3 }] },
  ];
  check("Services: categories in page order with counts (others A–Z, then Other); sorted by category then name",
    same(SU.categoriesOf(menu).map((c) => `${c.category}:${c.count}`), ["Haircuts:1", "Beard and shave:2", "Face care:1", "Combos:1", "Extras:1", "Other:1"])
      && same(SU.byCategory(menu).map((x) => x.id), ["b", "c", "d", "a", "g", "f", "e"]), JSON.stringify(SU.categoriesOf(menu)));
  check("Services: a combo reads 'Classic Haircut + Beard Design or Classic Shave + Gold Facial'; other services: null",
    SU.includesText(menu[6], menu) === "Classic Haircut + Beard Design or Classic Shave + Gold Facial" && SU.includesText(menu[0], menu) === null);
  const f = SU.checkServiceForm({ name: "Gold Facial", minutes: "60", price: "1500", category: "  Face   care ", description: " Full facial. " }, []);
  check("Services: category and description cleaned for the API; empty = none; too long refused",
    f.ok && f.body.category === "Face care" && f.body.description === "Full facial."
      && SU.checkServiceForm({ name: "X", minutes: "30", price: "1", category: "", description: "" }, []).body.category === null
      && !!SU.checkServiceForm({ name: "X", minutes: "30", price: "1", category: "y".repeat(41) }, []).errors.category
      && !("category" in SU.checkServiceForm({ name: "X", minutes: "30", price: "1" }, []).body));
}
check("SVC-1: service form turns inputs into the API body; refuses empty name, duplicate name, odd minutes and bad price in plain words",
  same(SU.checkServiceForm({ name: "  Eyebrow  threading ", minutes: "30", buffer: 5, price: "250" }, seed.SERVICES).body, { name: "Eyebrow threading", duration_minutes: 30, buffer_minutes: 5, price: 250 })
  && SU.checkServiceForm({ name: "", minutes: "30", price: "1" }, []).errors.name
  && SU.checkServiceForm({ name: "haircut", minutes: "30", price: "1" }, seed.SERVICES).errors.name.includes("already")
  && SU.checkServiceForm({ name: "Haircut", minutes: "45", price: "450" }, seed.SERVICES.filter((x) => x.org === "demo"), "haircut").ok
  && SU.checkServiceForm({ name: "X", minutes: "47", price: "1" }, []).errors.minutes
  && SU.checkServiceForm({ name: "X", minutes: "45", price: "-3" }, []).errors.price
  && same(SU.serviceChanges(seed.SERVICES[0], { name: "Haircut – Men", duration_minutes: 45, buffer_minutes: 0, price: 450 }), { price: 450 }));
check("Men / Women services: the services page groups Men, Women, Everyone; the desk switch shows that gender's services plus Everyone's; a new service must say who it's for",
  (() => {
    const demo = seed.SERVICES.filter((x) => x.org === "demo");
    const groups = SU.groupByAudience(demo);
    const men = SU.servicesForGender(demo, "men").map((x) => x.id), women = SU.servicesForGender(demo, "women").map((x) => x.id);
    return same(groups.map((g) => g.label), ["Men", "Women", "Everyone"])
      && men.includes("haircut") && men.includes("head-massage") && !men.includes("haircut-women") && !men.includes("bridal")
      && women.includes("haircut-women") && women.includes("bridal") && women.includes("head-massage") && !women.includes("beard-trim")
      && men.at(-1) === "head-massage" && women.at(-1) === "head-massage"
      && SU.groupByAudience([{ id: "old" }])[0].label === "Everyone"
      && SU.checkServiceForm({ name: "X", minutes: "30", price: "1", audience: "" }, []).errors.audience.includes("Men, Women or Everyone")
      && SU.checkServiceForm({ name: "X", minutes: "30", price: "1", audience: "men" }, []).body.audience === "men";
  })());
const GEO = await import("../src/lib/geo.js");
check("Branch map: a pasted point (numbers or a Google Maps link) is read; bad points and ranges are refused",
  same(GEO.parsePoint("12.9249, 80.1000"), { lat: 12.9249, lng: 80.1 }) && same(GEO.parsePoint("12.9249 80.1"), { lat: 12.9249, lng: 80.1 })
  && same(GEO.parsePoint("https://www.google.com/maps/place/x/@12.92494,80.10001,17z"), { lat: 12.92494, lng: 80.10001 })
  && same(GEO.parsePoint("https://maps.google.com/?q=13.085,80.2101"), { lat: 13.085, lng: 80.2101 })
  && GEO.parsePoint("") === null && GEO.parsePoint("Tambaram") === null && GEO.parsePoint("95, 80") === null && GEO.parsePoint("0, 0") === null
  && GEO.parseRange("6") === 6 && GEO.parseRange("2.5") === 2.5 && GEO.parseRange("0.2") === null && GEO.parseRange("51") === null && GEO.parseRange("2.3") === null);
check("STF-1: staff form needs a branch; shift must use a ticked branch, end after start, no overlap the same day; body sorted by day",
  !SU.checkStaffForm({ branchIds: [], rows: [] }).ok
  && SU.checkStaffForm({ branchIds: ["north"], rows: [{ weekday: 2, branch: "central", start: "10:00", end: "19:00" }] }).rowErrors[0].includes("ticked")
  && SU.checkStaffForm({ branchIds: ["north"], rows: [{ weekday: 2, branch: "north", start: "19:00", end: "10:00" }] }).rowErrors[0].includes("after")
  && Object.keys(SU.checkStaffForm({ branchIds: ["north", "central"], rows: [{ weekday: 2, branch: "north", start: "10:00", end: "14:00" }, { weekday: 2, branch: "central", start: "13:00", end: "19:00" }] }).rowErrors).length === 2
  && same(SU.checkStaffForm({ branchIds: ["north", "central"], rows: [{ weekday: 5, branch: "central", start: "10:00", end: "19:00" }, { weekday: 2, branch: "north", start: "10:00", end: "14:00" }, { weekday: 2, branch: "central", start: "15:00", end: "19:00" }] }).body.shifts.map((x) => `${x.weekday}${x.branch_id}`), ["2north", "2central", "5central"])
  && !("shifts" in SU.checkStaffForm({ branchIds: ["north"], withShifts: false }).body)
  && SU.affectedCount({ affected_bookings: 3 }) === 3 && SU.affectedCount({ affected: [1, 2] }) === 2 && SU.affectedText(1).includes("Needs action"));

{
  const R = await import("../src/lib/rules.js");
  const a = seed.APPOINTMENTS.find((x) => x.state === "booked");
  const longer = { ...db, services: db.services.map((x) => (x.id === a.service ? { ...x, minutes: x.minutes + 60 } : x)) };
  const off = { ...db, services: db.services.map((x) => (x.id === "haircut" ? { ...x, active: false } : x)) };
  const req = { org: "demo", branch: "central", stylist: "ST1", service: "haircut", customer: "C1", door: "desk", date: "2026-12-01", start: "15:00" };
  check("SVC-1: a booking keeps its stored end when the service gets longer; a switched-off service takes no new booking or slot, a move keeps it",
    R.endOf(longer, { ...a, end: "12:45" }) === "12:45" && R.apptMinutes(longer, { ...a, start: "12:00", end: "12:45" }) === 45
    && R.checkBooking(off, null, req).code === "SERVICE_INACTIVE"
    && R.checkBooking(off, null, { ...req, excludeId: "A99" }).code !== "SERVICE_INACTIVE"
    && R.findSlots(off, null, { org: "demo", branches: ["central"], service: "haircut" }).length === 0
    && SU.affectedCount({ affected_bookings: [{ branch_id: "central", n: 2 }], affected_total: 2 }) === 2
    && SU.setupErrorMessage({ status: 404, code: "404" }).includes("no longer exists")
    && SU.setupErrorMessage({ status: 422, code: "LAST_ACTIVE_OWNER" }).includes("owner"));
}

// 6. Isolation and fake data
check("Other Salon Ltd. rows never reach Demo slot search",
  findSlots(db, user("O1"), { org: "demo", branches: ["north", "central", "south"], service: "haircut", limit: 20 }).every((s) => s.branch !== "xmain"));
check("Every phone is in the fake range", seed.CUSTOMERS.every((x) => isFakePhone(x.phone)));
const words = JSON.stringify(seed).toLowerCase();
check("No 'revenue' in the seed", !words.includes("revenue"));

// BM-2: a branch's own service, and a salon-wide service switched off at one branch
{
  const { offeredAt } = await import("../src/lib/rules.js");
  const SU2 = await import("../src/lib/setup.js");
  const own = { id: "kids", org: "demo", name: "Kids cut", minutes: 30, buffer: 0, price: 250, whatsapp: true, active: true, branch: "central" };
  const db2 = { ...db, services: [...db.services, own], servicesOff: [{ branch: "north", service: "colour" }] };
  const hair = db2.services.find((s) => s.id === "colour");
  check("BM-2: own service only at its branch; salon-wide off at North only",
    offeredAt(db2, own, "central") && !offeredAt(db2, own, "north") && !offeredAt(db2, hair, "north") && offeredAt(db2, hair, "central"));
  check("BM-2: booking a service not offered at the branch -> SERVICE_NOT_AT_BRANCH",
    checkBooking(db2, user("O1"), { org: "demo", branch: "north", stylist: "ST2", service: "colour", date: "2026-12-02", start: "11:00", door: "desk" }).code === "SERVICE_NOT_AT_BRANCH");
  {
    const central = seed.BRANCHES.find((b) => b.id === "central");   // Tue–Sun 10:00–20:00
    const full = SU2.suggestShifts("branchHours", central, []);
    const same = SU2.suggestShifts("sameTime", central, [{ weekday: 4, branch: "central", start: "11:00", end: "21:00" }]);
    const miss = SU2.suggestShifts("missingDays", central, [{ weekday: 2, branch: "north", start: "10:00", end: "19:00" }, { weekday: 5, branch: "central", start: "12:00", end: "18:00" }]);
    check("Shift suggestions: branch hours, same time (clipped to closing), missing days (keeps other branches)",
      full.length === 6 && full.every((r) => r.start === "10:00" && r.end === "20:00") && !full.some((r) => r.weekday === 1)
      && same.length === 6 && same.every((r) => r.start === "11:00" && r.end === "20:00")
      && miss.length === 6 && miss.some((r) => r.branch === "north" && r.weekday === 2) && !miss.some((r) => r.branch === "central" && r.weekday === 2)
      && miss.filter((r) => r.branch === "central").every((r) => r.start === "12:00" && r.end === "18:00"));
  }
  check("SWAP-1: services list change — unchanged is undefined, 'every service' is []",
    SU2.serviceIdsChange([], { all: true, picked: [] }) === undefined
    && SU2.serviceIdsChange(["haircut"], { all: true, picked: ["haircut"] }).length === 0
    && SU2.serviceIdsChange([], { all: false, picked: ["colour", "haircut", "colour"] }).join() === "colour,haircut"
    && SU2.serviceIdsChange(["haircut", "colour"], { all: false, picked: ["colour", "haircut"] }) === undefined);
}

// Day view lanes (2026-12-13): with "Showing all states", cancelled or moved bookings sit BESIDE the real ones
{
  const B = (id, start, min, active) => ({ id, active, top: (start - 600) * 1.3 + 2, h: Math.max(min * 1.3 - 4, 34) });
  const L = laneLayout([B("real1000", 600, 45, true), B("real1045", 645, 20, true), B("real1115", 675, 45, true), B("real1200", 720, 45, true),
    B("cx1030", 630, 20, false), B("cx1100", 660, 20, false), B("cx1130a", 690, 20, false), B("cx1130b", 690, 20, false), B("moved1500", 900, 45, false)]);
  const at = (id) => `${L.get(id).lane}/${L.get(id).lanes}`;
  check("Day view lanes: real bookings keep the left lane; cancelled ones at the same time go beside them, never on top",
    ["real1000", "real1045", "real1115"].every((id) => L.get(id).lane === 0)
    && ["cx1030", "cx1100", "cx1130a", "cx1130b"].every((id) => L.get(id).lane >= 1)
    && L.get("cx1130a").lane !== L.get("cx1130b").lane && at("real1000") === "0/3",
    [...L].map(([k]) => `${k}=${at(k)}`).join(" "));
  check("Day view lanes: a block that touches nothing keeps the full width",
    at("real1200") === "0/1" && at("moved1500") === "0/1" && laneLayout([]).size === 0);
}

console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
