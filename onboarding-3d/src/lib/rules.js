// The rules every onboarding form follows. Pure functions (no React), so `npm run check` can test them with Node.
//
// COPIED, not imported, so the prototype never depends on salon-app/ (copied 2026-12-15; keep in step by hand):
//   checkServiceForm, SERVICE_LIMITS, BUFFER_CHOICES, AUDIENCES, CATEGORY_ORDER, checkStaffForm, suggestShifts
//       ← salon-app/client/src/lib/setup.js
//   NAME_RE, EMAIL_RE, ROLES, CHAT_ROLES (the "Add a person" rules) ← salon-app/client/src/pages/Setup.jsx (AddPersonModal)
//   tenDigits                                                            ← salon-app/client/src/components/PhoneInput.jsx
// NEW, from the database constraints in salon-app/src/db/migrations/001_core.sql (orgs, branches, branch_hours):
//   checkBusinessForm, RULE_LIMITS, defaultHours
import { toMin, toHHMM } from "./time.js";

/* ============================== copied: services ============================== */

export const SERVICE_LIMITS = { nameMax: 60, minMinutes: 5, maxMinutes: 480, maxBuffer: 60, maxPrice: 1000000, categoryMax: 40, descriptionMax: 300 };
export const BUFFER_CHOICES = [0, 5, 10, 15, 20, 30, 45, 60];
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7]; // ISO: 1 = Monday … 7 = Sunday

/** Who a service is for. WhatsApp shows it only to customers who chose that list. */
export const AUDIENCES = [
  { value: "men", label: "Men" },
  { value: "women", label: "Women" },
  { value: "all", label: "Everyone" },
];

export const CATEGORY_ORDER = ["Haircuts", "Beard and shave", "Hair spa", "Hair colour", "Hair treatments", "Face care",
  "Massage", "De-tan", "Waxing", "Nail care", "Groom styling", "Combos"];
export const NO_CATEGORY = "Other";

const wholeNumber = (v) => (String(v).trim() === "" ? NaN : Number(v));

/**
 * Check the service form. Returns { ok, body } with the API body, or { ok: false, errors: { field: message } }.
 * form: { name, minutes, buffer, price, audience?, category?, description? } (strings from inputs are fine)
 */
export function checkServiceForm(form, existing = [], selfId = null) {
  const errors = {};
  const name = String(form.name ?? "").trim().replace(/\s+/g, " ");
  const minutes = wholeNumber(form.minutes);
  const buffer = wholeNumber(form.buffer ?? 0);
  const price = wholeNumber(form.price);
  const L = SERVICE_LIMITS;

  if (!name) errors.name = "Give the service a name.";
  else if (name.length > L.nameMax) errors.name = `Keep the name under ${L.nameMax} letters.`;
  else if (existing.some((s) => s.id !== selfId && s.name.trim().toLowerCase() === name.toLowerCase()))
    errors.name = "There is already a service with this name.";

  if (!Number.isInteger(minutes)) errors.minutes = "Enter how many minutes it takes, as a whole number.";
  else if (minutes < L.minMinutes || minutes > L.maxMinutes) errors.minutes = `Between ${L.minMinutes} and ${L.maxMinutes} minutes.`;
  else if (minutes % 5) errors.minutes = "Use steps of 5 minutes (for example 45 or 50).";

  if (!Number.isInteger(buffer) || buffer < 0 || buffer > L.maxBuffer) errors.buffer = `Between 0 and ${L.maxBuffer} minutes.`;

  if (!Number.isInteger(price)) errors.price = "Enter the price in whole rupees.";
  else if (price < 0 || price > L.maxPrice) errors.price = "Enter a price from ₹0 upwards.";

  const audience = form.audience;
  if (audience !== undefined && !AUDIENCES.some((a) => a.value === audience)) errors.audience = "Choose who it's for: Men, Women or Everyone.";

  const category = form.category === undefined ? undefined : String(form.category).trim().replace(/\s+/g, " ") || null;
  const description = form.description === undefined ? undefined : String(form.description).trim() || null;
  if (category && category.length > L.categoryMax) errors.category = `Keep the category under ${L.categoryMax} letters.`;
  if (description && description.length > L.descriptionMax) errors.description = `Keep the description under ${L.descriptionMax} letters.`;

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, body: { name, duration_minutes: minutes, buffer_minutes: buffer, price, ...(audience !== undefined ? { audience } : {}),
    ...(category !== undefined ? { category } : {}), ...(description !== undefined ? { description } : {}) } };
}

/* ============================== copied: staff ============================== */

/**
 * Check a person's branches and weekly shifts.
 * rows: [{ weekday, branch, start, end }]  →  { ok, body: { branch_ids, shifts } } or { ok: false, message, rowErrors: {index: message} }
 */
export function checkStaffForm({ branchIds, rows = [], withShifts = true }) {
  if (!branchIds.length) return { ok: false, message: "Pick at least one branch.", rowErrors: {} };
  const rowErrors = {};
  rows.forEach((r, i) => {
    if (!r.weekday || !r.branch || !r.start || !r.end) rowErrors[i] = "Fill in the day, branch and times.";
    else if (!branchIds.includes(r.branch)) rowErrors[i] = "This branch isn't ticked above.";
    else if (toMin(r.end) <= toMin(r.start)) rowErrors[i] = "The end time must be after the start time.";
  });
  // One person can't be in two places at once: shifts on the same day must not overlap.
  const bad = new Set(Object.keys(rowErrors).map(Number));
  rows.forEach((a, i) => {
    if (bad.has(i)) return;
    const clash = rows.findIndex((b, j) => j !== i && !bad.has(j) && b.weekday === a.weekday
      && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end));
    if (clash >= 0) rowErrors[i] = "This overlaps another shift on the same day.";
  });
  if (Object.keys(rowErrors).length) return { ok: false, message: "Please fix the marked shifts.", rowErrors };
  const body = { branch_ids: branchIds };
  if (withShifts)
    body.shifts = [...rows]
      .sort((a, b) => a.weekday - b.weekday || toMin(a.start) - toMin(b.start))
      .map((r) => ({ branch_id: r.branch, weekday: r.weekday, start: r.start, end: r.end }));
  return { ok: true, body };
}

/**
 * One-click shift suggestions. Each returns the new list of rows; nothing is saved.
 * branch: { id, hours: { [isoWeekday]: { open, close } } } — the branch the suggestion is for.
 *  - "branchHours": one shift per open day, opening to closing time (replaces the rows at that branch)
 *  - "sameTime":   the first row's start/end on every open day (replaces the rows at that branch)
 *  - "missingDays": keeps the rows, adds the open days that have no shift yet, with the last row's times
 */
export function suggestShifts(kind, branch, rows = []) {
  const openDays = WEEKDAYS.filter((d) => branch.hours?.[d]);
  const others = rows.filter((r) => r.branch !== branch.id);
  const here = rows.filter((r) => r.branch === branch.id);
  const clip = (d, start, end) => {
    const h = branch.hours[d];
    const s = toMin(start) < toMin(h.open) ? h.open : start;
    const e = toMin(end) > toMin(h.close) ? h.close : end;
    return toMin(e) > toMin(s) ? { weekday: d, branch: branch.id, start: s, end: e } : null;
  };
  let next;
  if (kind === "branchHours") next = openDays.map((d) => ({ weekday: d, branch: branch.id, start: branch.hours[d].open, end: branch.hours[d].close }));
  else if (kind === "sameTime") {
    const first = here[0] ?? rows[0];
    next = first ? openDays.map((d) => clip(d, first.start, first.end)).filter(Boolean) : [];
  } else if (kind === "missingDays") {
    const last = here[here.length - 1] ?? rows[rows.length - 1];
    const taken = new Set(rows.map((r) => r.weekday));
    next = [...here, ...(last ? openDays.filter((d) => !taken.has(d)).map((d) => clip(d, last.start, last.end)).filter(Boolean) : [])];
  } else next = here;
  return [...others, ...next].sort((a, b) => a.weekday - b.weekday || toMin(a.start) - toMin(b.start));
}

/* ============================== copied: "Add a person" ============================== */

export const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 ._-]{1,29}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The owner can add every role (a General manager can't add another General manager; not relevant here). */
export const ROLES = [
  { value: "stylist", label: "Stylist" },
  { value: "receptionist", label: "Receptionist" },
  { value: "branch_manager", label: "Branch manager" },
  { value: "general_manager", label: "General manager" },
];
export const roleLabel = (v) => ROLES.find((r) => r.value === v)?.label ?? v;
/** The owner switches WhatsApp chats on per person for these roles; General managers always have it, stylists never. */
export const CHAT_ROLES = ["receptionist", "branch_manager"];

/** Phone box rule: 10 digits; a pasted "+91 …" or "91…" loses the country code. */
export const tenDigits = (raw) => {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  return d.slice(0, 10);
};

/* ============================== new: the business step ============================== */

/** [min, max, default] — the CHECKs on the orgs table. */
export const RULE_LIMITS = {
  lateCancelHours: [1, 168, 24],   // late_cancel_window_hours
  bookAheadDays: [1, 60, 14],      // booking_horizon_days
  minNoticeMinutes: [0, 240, 30],  // min_notice_minutes
};
export const SALON_NAME_MAX = 80;  // the database only says NOT NULL; the form keeps names readable
export const MAX_BRANCHES = 30;    // the screens are designed for up to 30 branches

/** Every day open 10:00–20:00, Sunday until 18:00: a starting point the owner changes. */
export const defaultHours = () => Object.fromEntries(WEEKDAYS.map((d) => [d, { open: true, from: "10:00", to: d === 7 ? "18:00" : "20:00" }]));
export const emptyBranch = (key) => ({ key, name: "", area: "", address: "", phone: "", hours: defaultHours() });
export const emptyBusiness = () => ({
  salonName: "",
  branches: [emptyBranch("b1")],
  rules: Object.fromEntries(Object.entries(RULE_LIMITS).map(([k, [, , def]]) => [k, def])),
});

/** Errors keyed by field path, inserted in the order the form shows them (so the first one is the first on screen). */
export function checkBusinessForm(b) {
  const errors = {};
  const name = String(b.salonName ?? "").trim();
  if (!name) errors.salonName = "Give your salon a name.";
  else if (name.length > SALON_NAME_MAX) errors.salonName = `Keep the name under ${SALON_NAME_MAX} letters.`;

  if (!b.branches.length) errors.branches = "Add at least one branch.";
  const seen = new Set();
  b.branches.forEach((br) => {
    const p = `branch.${br.key}`;
    const n = br.name.trim().toLowerCase();
    if (!n) errors[`${p}.name`] = "Name this branch, for example Anna Nagar.";
    else if (seen.has(n)) errors[`${p}.name`] = "Two branches can't have the same name.";
    seen.add(n);
    if (!br.area.trim()) errors[`${p}.area`] = "Which area is it in?";
    if (!br.address.trim()) errors[`${p}.address`] = "Add the street address.";
    const digits = tenDigits(br.phone).length;
    if (!digits) errors[`${p}.phone`] = "Add the branch's phone number.";
    else if (digits !== 10) errors[`${p}.phone`] = `Enter all 10 digits (${digits} so far).`;
  });

  b.branches.forEach((br) => {
    if (!WEEKDAYS.some((d) => br.hours[d]?.open)) errors[`hours.${br.key}`] = `${br.name.trim() || "This branch"} needs at least one open day.`;
    WEEKDAYS.forEach((d) => {
      const h = br.hours[d];
      if (h?.open && toMin(h.to) <= toMin(h.from)) errors[`hours.${br.key}.${d}`] = "Closing must be after opening.";
    });
  });

  for (const [k, [min, max]] of Object.entries(RULE_LIMITS)) {
    const v = String(b.rules[k] ?? "").trim();
    const n = Number(v);
    if (v === "" || !Number.isInteger(n) || n < min || n > max) errors[`rules.${k}`] = `Enter a whole number from ${min} to ${max}.`;
  }
  return { ok: Object.keys(errors).length === 0, errors };
}

/** The branch hours in the shape suggestShifts() expects. */
export const branchForShifts = (br) => ({
  id: br.key,
  hours: Object.fromEntries(WEEKDAYS.filter((d) => br.hours[d]?.open).map((d) => [d, { open: br.hours[d].from, close: br.hours[d].to }])),
});

/* ============================== the team step ============================== */

export const emptyPerson = (key, branchKeys = []) => ({
  key, name: "", role: "stylist", email: "", branchKeys: branchKeys.length === 1 ? [...branchKeys] : [], chat: false, shifts: [],
});

/** One person, with the AddPersonModal rules plus the shift rules for stylists. Keys: name, email, branches, shift.<i>. */
export function checkPerson(p, team, branchKeys) {
  const e = {};
  const name = p.name.trim();
  if (!NAME_RE.test(name)) e.name = "2–30 characters: letters, digits, spaces, dots or hyphens.";
  else if (team.some((o) => o.key !== p.key && o.name.trim().toLowerCase() === name.toLowerCase()))
    e.name = "Someone already has this name. Choose another one (for example ST6 or Priya K).";
  const email = p.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) e.email = "Enter their email address. They sign in with it.";
  else if (team.some((o) => o.key !== p.key && o.email.trim().toLowerCase() === email)) e.email = "That email is already used by another person.";
  const branches = p.branchKeys.filter((k) => branchKeys.includes(k));
  if (!branches.length) e.branches = "Pick at least one branch.";
  if (p.role === "stylist" && branches.length) {
    const c = checkStaffForm({ branchIds: branches, rows: p.shifts, withShifts: true });
    if (!c.ok) Object.entries(c.rowErrors).forEach(([i, msg]) => { e[`shift.${i}`] = msg; });
  }
  return e;
}

export function checkTeam(team, branchKeys) {
  const errors = {};
  if (!team.length) errors.team = "Add at least one person.";
  team.forEach((p) => {
    for (const [k, v] of Object.entries(checkPerson(p, team, branchKeys))) errors[`person.${p.key}.${k}`] = v;
  });
  return { ok: Object.keys(errors).length === 0, errors };
}

/** Stylists who can't be booked yet (no shifts): a warning, not a block. */
export const stylistsWithoutShifts = (team) => team.filter((p) => p.role === "stylist" && !p.shifts.length);

/* ============================== the menu step ============================== */

export const emptyService = (key, category = "") => ({
  key, name: "", minutes: "", buffer: 0, price: "", audience: "", category, description: "", where: "", whatsapp: true, sample: false,
});

export function checkMenu(menu, branchKeys) {
  const errors = {};
  if (!menu.length) errors.menu = "Add at least one service.";
  const others = menu.map((m) => ({ id: m.key, name: m.name }));
  menu.forEach((s) => {
    const c = checkServiceForm({ name: s.name, minutes: s.minutes, buffer: s.buffer, price: s.price, audience: s.audience,
      category: s.category, description: s.description }, others, s.key);
    if (!c.ok) for (const [k, v] of Object.entries(c.errors)) errors[`service.${s.key}.${k}`] = v;
    if (s.where && !branchKeys.includes(s.where)) errors[`service.${s.key}.where`] = "That branch is no longer in your list. Choose again.";
  });
  return { ok: Object.keys(errors).length === 0, errors };
}

/** Services still carrying the sample price (a warning before Continue, not a block). */
export const samplePricesLeft = (menu) => menu.filter((s) => s.sample).length;

/** Categories in page order with their services (the order the menu step shows them). */
export function groupByCategory(menu) {
  const rank = (c) => { const i = CATEGORY_ORDER.indexOf(c); return i >= 0 ? i : CATEGORY_ORDER.length; };
  const map = new Map();
  for (const s of menu) {
    const c = s.category?.trim() || NO_CATEGORY;
    if (!map.has(c)) map.set(c, []);
    map.get(c).push(s);
  }
  return [...map.entries()].sort(([a], [b]) => rank(a) - rank(b) || (a === NO_CATEGORY) - (b === NO_CATEGORY) || a.localeCompare(b))
    .map(([category, services]) => ({ category, services }));
}

export { toHHMM };
