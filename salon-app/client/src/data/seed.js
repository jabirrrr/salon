// Seed data for the Milestone 1 prototype.
// Copied from PRD §30 (salon-mvp-prd-v1.md, version 2.0). Everything here is fictional:
// no real people, phones use the +91-90000-000xx range, addresses are invented.
// Times are branch-local (Asia/Kolkata). Dates are "YYYY-MM-DD", times "HH:MM".

// Prototype clock. The PRD's injectable clock (§31.4) is fixed for the demo:
// Sunday 29 Nov 2026, 18:00 IST, the evening after the seed's reference week.
export const NOW = { date: "2026-11-29", time: "18:00" };

export const ORGS = [
  { id: "demo", name: "Demo Salon Co.", whatsapp: "+919000000090", lateWindowHours: 24, horizonDays: 14, minNoticeMinutes: 30 },
  { id: "other", name: "Other Salon Ltd.", whatsapp: "+919000000091", lateWindowHours: 24, horizonDays: 14, minNoticeMinutes: 30 },
];

// Branch phone numbers: fake (+91-90000-00101 … 106), added 2026-11-23 (decision C-PHONE) so the
// WhatsApp "change or cancel" reply can say "call {branch} on {branch_phone}" as in PRD W-31.
// Hours by ISO weekday (1 = Monday … 7 = Sunday). A missing day means closed.
const tueSun = (open, close) => Object.fromEntries([2, 3, 4, 5, 6, 7].map((d) => [d, { open, close }]));
const everyDay = (open, close) => Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, { open, close }]));
const monSat = (open, close) => Object.fromEntries([1, 2, 3, 4, 5, 6].map((d) => [d, { open, close }]));

export const BRANCHES = [
  // 2026-11-27 (decision BR-NAMES): branches named after their localities. The ids stay north/central/south/east/west
  // so bookings, logins (bm.central@…) and tests keep working; only what people see changed. Street addresses are invented.
  // `areas` = what a customer may type on WhatsApp to find this branch (the branch's own name first, then nearby places).
  // lat/lng (016) = the locality's centre, approximate, until the real shop is pinned; rangeKm = how far it serves.
  { id: "north", phone: "+919000000101", org: "demo", name: "Anna Nagar", area: "Chennai", address: "1 Example Street, Anna Nagar", areas: ["Anna Nagar", "Kilpauk", "Mogappair", "Aminjikarai", "Perambur"], lat: 13.085, lng: 80.2101, rangeKm: 5, hours: tueSun("10:00", "20:00") },
  { id: "central", phone: "+919000000102", org: "demo", name: "Chrompet", area: "Chennai", address: "2 Sample Road, Chrompet", areas: ["Chrompet", "Chromepet", "Hasthinapuram", "Radha Nagar", "Nemilichery"], lat: 12.9516, lng: 80.1462, rangeKm: 5, hours: tueSun("10:00", "20:00") },
  { id: "south", phone: "+919000000103", org: "demo", name: "Tambaram", area: "Chennai", address: "3 Demo Lane, Tambaram", areas: ["Tambaram", "East Tambaram", "West Tambaram", "Selaiyur", "Camp Road"], lat: 12.9249, lng: 80.1, rangeKm: 5, hours: everyDay("11:00", "21:00") },
  // Added 2026-11-20 (decision S-1): five demo branches. Not in PRD §30 yet.
  { id: "east", phone: "+919000000104", org: "demo", name: "Pallavaram", area: "Chennai", address: "4 Model Street, Pallavaram", areas: ["Pallavaram", "Pammal", "Anakaputhur", "Pozhichalur", "Zamin Pallavaram"], lat: 12.9675, lng: 80.1491, rangeKm: 5, hours: monSat("09:00", "19:00") },
  { id: "west", phone: "+919000000105", org: "demo", name: "Vandalur", area: "Chennai", address: "5 Mock Road, Vandalur", areas: ["Vandalur", "Perungalathur", "Urapakkam", "Mannivakkam", "Kolapakkam"], lat: 12.8913, lng: 80.081, rangeKm: 5, hours: tueSun("10:00", "20:00") },
  { id: "xmain", phone: "+919000000106", org: "other", name: "X-Main", area: "Midtown", address: "9 Test Avenue, Midtown", areas: [], hours: everyDay("10:00", "20:00") },
];

// Staff (PRD §30.3). Staff are known by their seed codes; the PRD gives them no personal names.
export const USERS = [
  { id: "O1", org: "demo", role: "owner", label: "Owner", branches: "all", email: "owner@demo-salon.example" },
  // `name` = the display name people see (2026-11-28, branches renamed BR-NAMES). The `id` stays the internal code
  // (membership m-BM-Central, emails) so logins and links keep working.
  { id: "BM-North", name: "BM-Anna Nagar", org: "demo", role: "manager", label: "Branch manager", branches: ["north"], email: "bm.north@demo-salon.example" },
  { id: "BM-Central", name: "BM-Chrompet", org: "demo", role: "manager", label: "Branch manager", branches: ["central"], email: "bm.central@demo-salon.example" },
  { id: "R-Central", name: "R-Chrompet", org: "demo", role: "receptionist", label: "Receptionist", branches: ["central"], email: "desk.central@demo-salon.example" },
  { id: "R-Empty", org: "demo", role: "receptionist", label: "Receptionist (no branch)", branches: [], email: "desk.empty@demo-salon.example" },
  { id: "ST1", org: "demo", role: "stylist", label: "Stylist", branches: ["central"], email: "st1@demo-salon.example", active: true },
  { id: "ST2", org: "demo", role: "stylist", label: "Stylist", branches: ["north", "central"], email: "st2@demo-salon.example", active: true },
  { id: "ST3", org: "demo", role: "stylist", label: "Stylist", branches: ["south"], email: "st3@demo-salon.example", active: true },
  { id: "BM-East", name: "BM-Pallavaram", org: "demo", role: "manager", label: "Branch manager", branches: ["east"], email: "bm.east@demo-salon.example" },
  { id: "BM-West", name: "BM-Vandalur", org: "demo", role: "manager", label: "Branch manager", branches: ["west"], email: "bm.west@demo-salon.example" },
  // 018: a General manager for three branches (Tambaram, Pallavaram, Vandalur): runs them like the owner, those only
  { id: "GM-South", org: "demo", role: "gm", label: "General manager", branches: ["south", "east", "west"], email: "gm@demo-salon.example" },
  { id: "ST4", org: "demo", role: "stylist", label: "Stylist", branches: ["east"], email: "st4@demo-salon.example", active: true },
  { id: "ST5", org: "demo", role: "stylist", label: "Stylist", branches: ["west"], email: "st5@demo-salon.example", active: true },
  { id: "X-Owner", org: "other", role: "owner", label: "Owner", branches: "all", email: "owner@other-salon.example" },
];

// Weekly shifts per stylist per branch (ISO weekdays).
export const SHIFTS = [
  ...[2, 3, 4, 5, 6, 7].map((d) => ({ stylist: "ST1", branch: "central", day: d, start: "10:00", end: "19:00" })),
  ...[2, 3, 4].map((d) => ({ stylist: "ST2", branch: "north", day: d, start: "10:00", end: "19:00" })),
  ...[5, 6, 7].map((d) => ({ stylist: "ST2", branch: "central", day: d, start: "10:00", end: "19:00" })),
  ...[1, 2, 3, 4, 5, 6, 7].map((d) => ({ stylist: "ST3", branch: "south", day: d, start: "11:00", end: "21:00" })),
  ...[1, 2, 3, 4, 5, 6].map((d) => ({ stylist: "ST4", branch: "east", day: d, start: "09:00", end: "18:00" })),
  ...[2, 3, 4, 5, 6, 7].map((d) => ({ stylist: "ST5", branch: "west", day: d, start: "10:00", end: "19:00" })),
];

export const SERVICES = [
  // Separate men's and women's services (developer decision 2026-11-30). Prices are examples until Razeen gives the real ones.
  { id: "haircut", org: "demo", name: "Haircut – Men", minutes: 45, buffer: 0, price: 400, whatsapp: true, active: true, audience: "men" },
  { id: "beard-trim", org: "demo", name: "Beard trim", minutes: 20, buffer: 0, price: 150, whatsapp: true, active: true, audience: "men" },
  { id: "colour-men", org: "demo", name: "Hair colour – Men", minutes: 60, buffer: 0, price: 900, whatsapp: true, active: true, audience: "men" },
  { id: "haircut-women", org: "demo", name: "Haircut – Women", minutes: 45, buffer: 0, price: 600, whatsapp: true, active: true, audience: "women" },
  { id: "colour", org: "demo", name: "Hair colour – Women", minutes: 120, buffer: 0, price: 1800, whatsapp: true, active: true, audience: "women" },
  { id: "bridal", org: "demo", name: "Bridal makeup", minutes: 180, buffer: 0, price: 6000, whatsapp: false, active: true, audience: "women" },
  { id: "head-massage", org: "demo", name: "Head massage", minutes: 30, buffer: 0, price: 300, whatsapp: true, active: true, audience: "all" },
  { id: "x-haircut", org: "other", name: "Haircut", minutes: 45, buffer: 0, price: 400, whatsapp: true, active: true, audience: "all" },
];

export const CUSTOMERS = [
  { id: "C1", org: "demo", name: "Asha", phone: "+919000000001", createdVia: "Front desk (Anna Nagar)", photoConsent: false, note: null },
  { id: "C2", org: "demo", name: "Ravi", phone: "+919000000002", createdVia: "Front desk (Chrompet)", photoConsent: false, note: null },
  {
    id: "C3", org: "demo", name: "Karthik", phone: "+919000000003", createdVia: "WhatsApp",
    photoConsent: true, photoConsentNote: "Granted 2026-11-20, recorded by R-Central",
    note: { text: "Skin fade #1, scissor top 3 cm", by: "ST1", sampleImage: true },
  },
  { id: "X-C1", org: "other", name: "X-C1 (fictional)", phone: "+919000000001", createdVia: "Front desk", photoConsent: false, note: null },
];

export const ABSENCES = [
  { stylist: "ST1", date: "2026-11-27", reason: "sick", recordedBy: "BM-Central", at: "2026-11-27T08:30" },
];

export const CLOSURES = [
  { id: "CL1", branch: "central", label: "Diwali (test label)", from: "2026-11-30", to: "2026-12-01", addedBy: "O1", at: "2026-11-23T09:00" },
];

const a = (id, branch, date, start, stylist, customer, service, source, state, extra = {}) => ({
  id, org: branch === "xmain" ? "other" : "demo", branch, date, start, stylist, customer, service, source, state,
  createdBy: source === "whatsapp" ? null : extra.createdBy ?? (branch === "north" ? "BM-North" : branch === "south" ? "O1" : "R-Central"),
  ...extra,
});

// PRD §30.7: final states of the reference week, plus next week's B01/B02.
export const APPOINTMENTS = [
  // Central (16 rows)
  a("A01", "central", "2026-11-24", "11:00", "ST1", "C1", "haircut", "desk", "completed"),
  a("A02", "central", "2026-11-24", "14:00", "ST1", "C2", "colour", "desk", "completed"),
  a("A03", "central", "2026-11-25", "10:00", "ST1", "C3", "haircut", "whatsapp", "completed", { rating: { stars: 4 } }),
  a("A04", "central", "2026-11-25", "12:00", "ST1", "C1", "haircut", "desk", "cancelled", { cancel: { by: "customer", at: "2026-11-25T08:00" } }),
  a("A05", "central", "2026-11-26", "11:00", "ST1", "C2", "haircut", "desk", "cancelled", { cancel: { by: "customer", at: "2026-11-23T10:00" } }),
  a("A06", "central", "2026-11-26", "15:00", "ST1", "C3", "colour", "whatsapp", "cancelled", { cancel: { by: "customer", at: "2026-11-26T09:00", note: "By phone to R-Central" } }),
  a("A07", "central", "2026-11-27", "10:00", "ST1", "C1", "haircut", "desk", "cancelled", { cancel: { by: "salon", at: "2026-11-27T08:35", note: "ST1 absent" } }),
  a("A08", "central", "2026-11-27", "12:00", "ST1", "C2", "haircut", "desk", "cancelled", { cancel: { by: "salon", at: "2026-11-27T08:35", note: "ST1 absent" } }),
  a("A09", "central", "2026-11-27", "14:00", "ST1", "C3", "haircut", "desk", "rescheduled", { movedTo: "A10", moveReason: "salon_initiated" }),
  a("A10", "central", "2026-11-27", "14:00", "ST2", "C3", "haircut", "desk", "completed", { replaces: "A09", createdBy: "BM-Central", rating: { stars: 5 } }),
  a("A11", "central", "2026-11-28", "11:00", "ST2", "C1", "haircut", "desk", "rescheduled", { movedTo: "A12", moveReason: "customer" }),
  a("A12", "central", "2026-11-29", "12:00", "ST2", "C1", "haircut", "desk", "completed", { replaces: "A11" }),
  a("A13", "central", "2026-11-28", "15:00", "ST1", "C2", "haircut", "whatsapp", "rescheduled", { movedTo: "A14", moveReason: "customer" }),
  a("A14", "central", "2026-11-28", "16:00", "ST1", "C2", "haircut", "desk", "no_show", { replaces: "A13" }),
  a("A15", "central", "2026-11-29", "10:00", "ST1", "C3", "haircut", "desk", "completed"),
  a("A16", "central", "2026-11-29", "17:00", "ST2", "C2", "haircut", "desk", "booked"),
  // North
  a("N01", "north", "2026-11-24", "12:00", "ST2", "C1", "haircut", "desk", "completed"),
  a("N02", "north", "2026-11-25", "16:00", "ST2", "C1", "haircut", "whatsapp", "no_show"),
  a("N03", "north", "2026-11-26", "14:30", "ST2", "C2", "haircut", "desk", "completed", { walkIn: true }),
  a("N04", "north", "2026-11-26", "15:15", "ST2", "C3", "haircut", "whatsapp", "completed", { rating: { stars: 5, comment: "Great fade" } }),
  // South
  a("S01", "south", "2026-11-28", "12:00", "ST3", "C1", "haircut", "desk", "completed"),
  // Next week (closure test, PRD §30.7): made before the Central closure, so they need action.
  a("B01", "central", "2026-12-01", "11:00", "ST1", "C3", "haircut", "desk", "booked"),
  a("B02", "central", "2026-12-01", "12:00", "ST1", "C2", "haircut", "whatsapp", "booked"),
  // East and West (decision S-1, 2026-11-20) — fictional, not in PRD §30 yet
  a("E01", "east", "2026-11-23", "10:00", "ST4", "C2", "haircut", "desk", "completed", { createdBy: "BM-East" }),
  a("E02", "east", "2026-11-26", "12:00", "ST4", "C1", "colour", "whatsapp", "completed"),
  a("E03", "east", "2026-12-02", "11:00", "ST4", "C3", "haircut", "desk", "booked", { createdBy: "BM-East" }),
  a("W01", "west", "2026-11-28", "15:00", "ST5", "C3", "haircut", "desk", "completed", { createdBy: "BM-West" }),
  a("W02", "west", "2026-12-01", "10:30", "ST5", "C1", "haircut", "whatsapp", "booked"),
  // Other Salon Ltd. — never visible to Demo Salon Co.
  a("X01", "xmain", "2026-11-26", "12:00", null, "X-C1", "x-haircut", "desk", "booked", { createdBy: "X-Owner" }),
];
