// Staff & services editing (decisions SVC-1 and STF-1, owner only). Pure rules so npm run check can test them;
// the server checks everything again.
import { toHHMM, toMin } from "./time.js";

export const SERVICE_LIMITS = { nameMax: 60, minMinutes: 5, maxMinutes: 480, maxBuffer: 60, maxPrice: 1000000, categoryMax: 40, descriptionMax: 300 };
export const BUFFER_CHOICES = [0, 5, 10, 15, 20, 30, 45, 60];
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7]; // ISO: 1 = Monday … 7 = Sunday

/** Shift times every 30 minutes, 06:00 to 23:30, plus any odd time already saved so it still shows. */
export function timeChoices(extra = []) {
  const set = new Set();
  for (let m = 6 * 60; m <= 23 * 60 + 30; m += 30) set.add(toHHMM(m));
  for (const t of extra) if (t) set.add(t);
  return [...set].sort((a, b) => toMin(a) - toMin(b));
}

const wholeNumber = (v) => (String(v).trim() === "" ? NaN : Number(v));

/**
 * Check the service form. Returns { ok, body } with the API body, or { ok: false, errors: { field: message } }.
 * form: { name, minutes, buffer, price } (strings from inputs are fine)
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

  // 020: optional category and short description (empty = none)
  const category = form.category === undefined ? undefined : String(form.category).trim().replace(/\s+/g, " ") || null;
  const description = form.description === undefined ? undefined : String(form.description).trim() || null;
  if (category && category.length > L.categoryMax) errors.category = `Keep the category under ${L.categoryMax} letters.`;
  if (description && description.length > L.descriptionMax) errors.description = `Keep the description under ${L.descriptionMax} letters.`;

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, body: { name, duration_minutes: minutes, buffer_minutes: buffer, price, ...(audience !== undefined ? { audience } : {}),
    ...(category !== undefined ? { category } : {}), ...(description !== undefined ? { description } : {}) } };
}

/** 020: the Services page's category order (the sample menu's order first, then any others A–Z, then "no category"). */
export const CATEGORY_ORDER = ["Haircuts", "Beard and shave", "Hair spa", "Hair colour", "Hair treatments", "Face care",
  "Massage", "De-tan", "Waxing", "Nail care", "Groom styling", "Combos"];
export const NO_CATEGORY = "Other";
const catRank = (c) => { const i = CATEGORY_ORDER.indexOf(c ?? NO_CATEGORY); return i >= 0 ? i : c ? CATEGORY_ORDER.length : CATEGORY_ORDER.length + 1; };
/** The categories in use, in page order, with how many services each has. */
export function categoriesOf(services) {
  const n = new Map();
  for (const s of services) { const c = s.category || NO_CATEGORY; n.set(c, (n.get(c) ?? 0) + 1); }
  return [...n.entries()].sort(([a], [b]) => catRank(a === NO_CATEGORY ? null : a) - catRank(b === NO_CATEGORY ? null : b) || a.localeCompare(b))
    .map(([category, count]) => ({ category, count }));
}
/** Services sorted by category (page order), then name. */
export const byCategory = (services) => [...services].sort((a, b) =>
  catRank(a.category || null) - catRank(b.category || null) || String(a.category ?? "").localeCompare(String(b.category ?? "")) || a.name.localeCompare(b.name));
/** A combo's contents as text: "Classic Haircut + Beard Design or Classic Shave + …" (null if it isn't a combo). */
export function includesText(service, services) {
  if (!service.includes?.length) return null;
  const name = (id) => services.find((x) => x.id === id)?.name ?? "a removed service";
  const groups = [];
  for (const it of service.includes) {
    const last = groups[groups.length - 1];
    if (last && last.group === it.group) last.names.push(name(it.id)); else groups.push({ group: it.group, names: [name(it.id)] });
  }
  return groups.map((g) => g.names.join(" or ")).join(" + ");
}

/** Who a service is for (migration 011). WhatsApp shows it only to customers who chose that list (or "Show all"). */
export const AUDIENCES = [
  { value: "men", label: "Men" },
  { value: "women", label: "Women" },
  { value: "all", label: "Everyone" },
];

/** The services page groups: Men, Women, then Everyone (a service with no audience counts as Everyone). */
export function groupByAudience(services) {
  return AUDIENCES.map((a) => ({ ...a, services: services.filter((s) => (s.audience ?? "all") === a.value) }))
    .filter((g) => g.services.length);
}

/** Front desk: the services for the Men / Women switch = that gender's services first, then Everyone's. */
export function servicesForGender(services, gender) {
  const aud = (s) => s.audience ?? "all";
  return [...services.filter((s) => aud(s) === gender), ...services.filter((s) => aud(s) === "all")];
}

/** Only the fields that changed, for PUT /api/services/:id. */
export function serviceChanges(service, body) {
  const before = { name: service.name, duration_minutes: service.minutes, buffer_minutes: service.buffer ?? 0, price: service.price, audience: service.audience ?? "all",
    category: service.category ?? null, description: service.description ?? null };
  return Object.fromEntries(Object.entries(body).filter(([k, v]) => before[k] !== v));
}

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
 * One-click shift suggestions (developer, 2026-11-28). Each returns the new list of editable rows; nothing is saved.
 * branch: { id, hours: { [isoWeekday]: { open, close } } } — the branch the suggestion is for.
 *  - "branchHours": one shift per open day, opening to closing time (replaces the rows at that branch)
 *  - "sameTime":   the first row's start/end on every open day (replaces the rows at that branch)
 *  - "missingDays": keeps the rows, adds the open days that have no shift yet, with the last row's times
 * Rows at other branches are kept as they are. Times are clipped to the branch hours of each day.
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
    const taken = new Set(rows.map((r) => r.weekday));   // a person can't be at two branches on the same day by this button
    next = [...here, ...(last ? openDays.filter((d) => !taken.has(d)).map((d) => clip(d, last.start, last.end)).filter(Boolean) : [])];
  } else next = here;
  return [...others, ...next].sort((a, b) => a.weekday - b.weekday || toMin(a.start) - toMin(b.start));
}

/**
 * SWAP-1 "Services they do": [] means every service. Returns the new list to send, or undefined when nothing changed.
 * all: true = every service; picked: the ticked service ids (when all is false).
 */
export function serviceIdsChange(before, { all, picked }) {
  const next = all ? [] : [...new Set(picked)].sort();
  const prev = [...before].sort();
  return next.join() === prev.join() ? undefined : next;
}

/** How many booked appointments a shift change or switch-off left outside working hours (server: affected_total). */
export const affectedCount = (data) => {
  if (Number.isFinite(Number(data?.affected_total))) return Number(data.affected_total);
  const v = data?.affected_bookings ?? data?.affectedBookings ?? data?.affected;
  if (Array.isArray(v) && v.every((x) => x && typeof x === "object" && "n" in x)) return v.reduce((t, x) => t + Number(x.n || 0), 0);
  return Array.isArray(v) ? v.length : Number.isFinite(Number(v)) ? Number(v) : null;
};

export const affectedText = (n) =>
  n == null ? "" : n === 0 ? "No booked appointments are affected."
    : `${n} booked appointment${n === 1 ? " is" : "s are"} now outside this person's hours. You'll find ${n === 1 ? "it" : "them"} in Needs action.`;

/** Server answers in plain words. */
export function setupErrorMessage(r) {
  const byCode = {
    SERVICE_NAME_TAKEN: "There is already a service with this name.",
    LAST_ACTIVE_OWNER: "The salon needs at least one owner who can sign in, so this owner can't be switched off.",
    SERVICE_INACTIVE: "This service is switched off. Switch it back on first.",
    UNKNOWN_BRANCH: "One of the branches isn't part of your salon.",
    SHIFT_OVERLAP: "Two shifts on the same day overlap. Please fix them.",
    CANNOT_SWITCH_OFF_SELF: "You can't switch off your own account.",
    // BM-2: a branch manager's limits
    SHARED_STAFF_OWNER_ONLY: "This person also works at another branch, so only the owner can switch them off or change their services.",
    OTHER_BRANCH_OWNER_ONLY: "Only the owner can change other branches.",
    SERVICE_NOT_AT_BRANCH: "This service isn't offered at this branch.",
    NETWORK: "Can't reach the server. Check that it is running, then try again.",
  };
  if (byCode[r.code]) return byCode[r.code];
  if (r.code === "VALIDATION_FAILED") return r.message ? `Please check the form: ${r.message}` : "Please check the form and try again.";
  // No access and not found come back as plain HTTP codes ("403", "404").
  if (r.status === 403 || r.code === "403") return "You can't change this. Ask the owner.";
  if (r.status === 404 || r.code === "404") return "This person or service no longer exists. Close this window to see the latest list.";
  if (r.status === 409) return r.message ?? "Someone else changed this just now. Please try again.";
  return r.message ?? "Something went wrong. Please try again.";
}
