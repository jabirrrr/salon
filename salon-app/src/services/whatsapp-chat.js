// The WhatsApp chat engine (PRD §22, states W-01 … W-91). No database, no network, no clock of its own:
// everything it needs comes in through `d` (see whatsapp-db.js for the real one), so it can be tested without Meta.
// Replies are short plain text; the customer answers with a number or a word. Numbered choices at the end of a reply
// are sent as WhatsApp buttons or a list by whatsapp-sender.js (KAP-2), with the numbers as ids: keep them "N Label".
//
// Booking flow v2 (developer decision 2026-11-27, migration 011): name (new customers) -> gender, asked once and saved
// (only filters the service list) -> area (a location pin, a tapped branch, a typed branch name, or a typed place that
// Google finds: geocoding, 016; never stored) -> nearest branch ->
// service (with its price, A1) -> preferred stylist (A2) -> the next free times at that branch -> summary ->
// 1 Confirm / 2 Other times / 3 Not now. After a visit: a stylist rating, then the branch's Google review link (A3).
import { byDistance } from "./geo.js";
export const IDLE_MS = 30 * 60 * 1000;          // PRD §22.1 (proposal): 30 minutes idle -> start again
export const MAX_NAME_TRIES = 3;
const NAME_RE = /^\p{L}[\p{L}\p{M} .'’-]{0,79}$/u;

// Privacy note (DRAFT, W-LIVE, project-docs/whatsapp-privacy-notice-draft.md): one short line inside the welcome, in the
// same message as the name question, only when the door is open to everyone (d.privacyNotice true). Developer
// 2026-12-09: short and merged, not a separate message. Change the wording there and here together.
export const PRIVACY_NOTE = "We keep your number, name, gender and bookings only for your appointments, never for marketing. To delete them, tell us at the desk.";

export const cleanName =(t) => { const s = String(t ?? "").trim().replace(/\s+/g, " "); return NAME_RE.test(s) ? s : null; };
const norm = (t) => String(t ?? "").trim().toLowerCase().replace(/[.!]+$/, "");

// ---- branch-name matching (pure, exported for tests) ----
/** Case-insensitive, without spaces, dots, hyphens (and apostrophes/commas): "K.K. Nagar" -> "kknagar". */
export const normArea = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[\s.\-'’,]+/g, "");
export function editDistance(a, b) {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]; prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = keep;
    }
  }
  return prev[b.length];
}
/** A small typo is fine: up to 1 wrong letter for names of 4–6 letters, up to 2 for 7 or more, none below 4. */
const typoAllowance = (len) => (len >= 7 ? 2 : len >= 4 ? 1 : 0);
/**
 * The branches whose NAME is the typed text (developer 2026-12-05: the hand-made area lists were removed; any other
 * place goes to Google geocoding). Exact matches (after normArea: "chrompet", "Chrompet.") win; only if there is
 * none, names within the typo allowance count ("Chromepet"). branches: [{ id, name, address }].
 */
export function matchBranches(input, branches) {
  const q = normArea(input);
  if (q.length < 2 || q.length > 40) return [];
  const nameOf = (b) => normArea(b.name);
  const exact = branches.filter((b) => nameOf(b) === q);
  if (exact.length) return exact;
  return branches.filter((b) => {
    const a = nameOf(b);
    const k = typoAllowance(a.length);
    return a && k > 0 && Math.abs(a.length - q.length) <= k && editDistance(a, q) <= k;
  });
}

/**
 * A2: the stylists whose name matches a typed name (same normalising and typo rule as branch names). The whole name exactly
 * wins, then one word of it ("Priya" for "Priya R"), then small typos. stylists: [{ id, name }].
 */
export function matchStylists(input, stylists) {
  const q = normArea(input);
  if (q.length < 2 || q.length > 40) return [];
  const whole = (s) => normArea(s.name);
  const words = (s) => String(s.name ?? "").split(/\s+/).map(normArea).filter(Boolean);
  const exact = stylists.filter((s) => whole(s) === q);
  if (exact.length) return exact;
  const word = stylists.filter((s) => words(s).includes(q));
  if (word.length) return word;
  const near = (a) => { const k = typoAllowance(a.length); return k > 0 && Math.abs(a.length - q.length) <= k && editDistance(a, q) <= k; };
  return stylists.filter((s) => near(whole(s)) || words(s).some(near));
}

/** A1: Indian rupees — ₹, Indian digit grouping (₹1,50,000), no decimals for whole rupees. "" when there is no price. */
export function rupees(v) {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return "";
  const [int, dec] = n.toFixed(2).split(".");
  const head = int.slice(0, -3), tail = int.slice(-3);
  return `₹${head ? head.replace(/\B(?=(\d{2})+$)/g, ",") + "," : ""}${tail}${dec === "00" ? "" : "." + dec}`;
}
/** "45 min · ₹400" (the price left out when unknown, e.g. a chat started before prices were shown). */
const detailOf = (minutes, price) => `${minutes} min${rupees(price) ? ` · ${rupees(price)}` : ""}`;
/** A service line: "Haircut – Men (45 min · ₹400)". On WhatsApp the list row shows the service as its title and
 *  "45 min · ₹400" under it, for every service alike (audit 2026-12-04: with " · " some rows split mid-way). */
export const serviceLine = (x) => `${x.name} (${detailOf(x.minutes, x.price)})`;

// plain sentences for the booking refusals (PRD §27): never an error code
const SENTENCE = {
  STAFF_CONFLICT: "Sorry, that time was just taken.",
  STAFF_ON_BREAK: "Sorry, that time is no longer free.",
  STAFF_ABSENT: "Sorry, that time is no longer free.",
  STAFF_NOT_ON_SHIFT_AT_BRANCH: "Sorry, that time is no longer free.",
  BRANCH_CLOSED: "Sorry, the branch is closed then.",
  OUTSIDE_BRANCH_HOURS: "Sorry, that time is outside opening hours.",
  OUTSIDE_BOOKING_WINDOW: "Sorry, we can only book at least 30 minutes ahead and within the next 2 weeks.",
  START_IN_PAST: "Sorry, that time has passed.",
  CUSTOMER_CONFLICT: "You already have a booking at that time.",
  SERVICE_NOT_ON_WHATSAPP: "Sorry, that service can't be booked on WhatsApp.",
  SERVICE_INACTIVE: "Sorry, that service is no longer offered.",
};
// refusals where fresh other times make sense; the others go back to the menu
const FRESH_OTHERS = new Set(["STAFF_CONFLICT", "STAFF_ON_BREAK", "STAFF_ABSENT", "STAFF_NOT_ON_SHIFT_AT_BRANCH", "BRANCH_CLOSED", "OUTSIDE_BRANCH_HOURS", "START_IN_PAST", "OUTSIDE_BOOKING_WINDOW"]);

const menu = "1 Book\n2 My bookings\n3 Help\n(Reply with a number)";
// developer 2026-12-09: Man / Woman / Other (stored as men / women / all, migration 011; Other sees every service)
const GENDER_Q = "To show you the right services: are you a man or a woman?\n1 Man\n2 Woman\n3 Other";
const GENDER_WORDS = { 1: "men", men: "men", man: "men", male: "men", 2: "women", women: "women", woman: "women", female: "women", ladies: "women",
  3: "all", other: "all", others: "all", all: "all", "show all": "all" };
// 2026-11-28 (developer): the branches come as a tap-to-choose list under this question; typing an area still works.
// 2026-12-01 (developer): or send a location pin / type an address -> nearest branches within their range (016).
const AREA_Q = "Which area are you in? Send your location (📎 → Location), choose your branch, or type your area or address (for example Selaiyur or Pammal).";
// "Not now", not "Cancel" (developer decision 2026-12-03): customers can't cancel bookings on WhatsApp (CHG-1)
const CONFIRM_CHOICES = "1 Confirm\n2 Other times\n3 Not now";
// D13 rating list (also sent by whatsapp-feedback.js): row 1 = 5 stars … row 5 = 1 star; A3: row 6 = Skip
export const RATING_LABELS = ["★★★★★ Excellent", "★★★★ Good", "★★★ OK", "★★ Poor", "★ Bad"];
const RATING_STARS = [5, 4, 3, 2, 1];
const RATING_CHOICES = [...RATING_LABELS, "Skip"].map((x, n) => `${n + 1} ${x}`).join("\n");
/** A3: the after-visit question (whatsapp-feedback.js sends it under the thank-you). */
export const ratingQuestion = (stylist) => `How would you rate ${stylist || "your stylist"}?\n${RATING_CHOICES}`;
// typed words for the rows ("ok" alone is left out: it is too often just "OK, thanks")
const RATING_WORDS = { excellent: 5, good: 4, poor: 2, bad: 1 };
/** The answer to the rating question: 1–5 stars, 0 = Skip, null = not an answer to it. */
function starsOf(t) {
  const i = pick(t, RATING_STARS.length + 1);
  if (i >= 0) return i < RATING_STARS.length ? RATING_STARS[i] : 0;
  if (/^(skip|no|no thanks|not now|later)$/.test(t)) return 0;
  const m = /^([1-5])\s*stars?$/.exec(t);
  if (m) return Number(m[1]);
  const drawn = (t.match(/[★⭐]/g) ?? []).length;                       // "★★★★" or a pasted row label
  if (drawn >= 1 && drawn <= 5) return drawn;
  return RATING_WORDS[t.replace(/[★⭐]/g, "").trim()] ?? null;
}
// A2: the preferred-stylist question (the branch's stylists come as a tap-to-choose list; any name can be typed)
const STYLIST_Q = "Do you have a preferred stylist? Choose one, or type their name.";
const ANY_STYLIST = /^(any|any ?one|any ?body|any stylist|no|no preference|none|no one|doesn'?t matter)$/;
const SHOWN_STYLISTS = 9;                                                 // + "1 Any stylist" = WhatsApp's 10 list rows
// A4: with more than 10 branches the area question shows 9 at a time and "10 More branches"
const BRANCH_PAGE = 9;
const pick = (t, n) => { const m = /^\s*(\d{1,2})\s*$/.exec(t); const i = m ? Number(m[1]) : NaN; return i >= 1 && i <= n ? i - 1 : -1; };
const branchOf = (b) => ({ id: b.id, name: b.name, address: b.address, phone: b.phone ?? "" });
const kmText = (k) => (k < 0.1 ? "<0.1" : k >= 10 ? String(Math.round(k)) : String(k));   // never "0 km"

/**
 * One incoming message -> { customerId?, replies: [{ kind, text }] }. Saves the sender's state through d.saveSession.
 * d: { org:{name}, realNow(), loadSession(sender), saveSession(sender, state, context), clearSession(sender),
 *      findCustomer(sender) -> {id, display_name, gender}, createCustomer(sender, name), saveGender(customerId, gender),
 *      listBranches() -> [{id, name, address, phone, lat, lng, range_km}], geocode(text) -> {lat,lng}|null, listServices(gender, branchId) -> [{id, name, minutes, price}],
 *      findTimes(serviceId, branchId, customerId, stylistId?) -> [{branch_id, stylist_id, stylist, date, time, day, time12, label}],
 *      listStylists(serviceId, branchId, customerId) -> [{id, name, last}], allStylists() -> [{id, name}],
 *      stylistBranches(serviceId, stylistId, customerId, fromBranchId) -> [{branch, km, first: slot|null}],
 *      book(customerId, slot, serviceId), myBookings(customerId), contact(customerId), saveRating, saveComment,
 *      reviewLink(customerId, appointmentId) }
 */
/** extra.location = {lat,lng} from a WhatsApp location pin (already checked by the door; never stored). */
export async function handleMessage(d, sender, rawText, extra = {}) {
  const t = norm(rawText);
  const say = (kind, text) => ({ kind, text });
  let customer = await d.findCustomer(sender);
  let s = await d.loadSession(sender);
  // idle: start again (nothing booked is lost). Not for the after-visit rating: customers answer it hours later.
  if (s && !String(s.state).startsWith("feedback") && d.realNow() - new Date(s.updated_at) > IDLE_MS) s = null;

  const out = (replies) => ({ customerId: customer?.id, replies });
  const help = async () => {
    const c = await d.contact(customer.id);
    await d.saveSession(sender, "menu", {});
    return out([say("chat", `I can book an appointment or show your bookings. Tap Book to start, or call ${c.name} on ${c.phone} to talk to us.\n${menu}`)]);
  };
  // ---- booking v2 steps ----
  const askGender = async (prefix = "") => {
    await d.saveSession(sender, "gender", {});
    return out([say("chat", `${prefix}${GENDER_Q}`)]);
  };
  const askArea = async (prefix = "", offset = 0) => {
    // The branches as numbered choices (WhatsApp shows them as a list button: one tap, no typing). At most 10 rows:
    // up to 10 branches all at once; more than 10 (A4) -> 9 at a time and "10 More branches".
    const all = await d.listBranches();
    const paged = all.length > 10;
    const from = paged && offset < all.length ? offset : 0;
    const branches = paged ? all.slice(from, from + BRANCH_PAGE) : all;
    const more = paged && from + BRANCH_PAGE < all.length;
    await d.saveSession(sender, "area", { branches: branches.map(branchOf), offset: from, more });
    const rows = branches.map((b, i) => `${i + 1} ${b.name}`).concat(more ? [`${BRANCH_PAGE + 1} More branches`] : []);
    const head = from ? `${prefix}More branches. Choose yours, or type your area or send your location:` : `${prefix}${AREA_Q}`;
    return out([say("chat", head + (rows.length ? "\n" + rows.join("\n") : ""))]);
  };
  const startBooking = (prefix = "") => (customer.gender ? askArea(prefix) : askGender(prefix));
  const showServices = async (branch, prefix = "") => {
    const services = await d.listServices(customer.gender ?? "all", branch.id);
    if (!services.length) {
      await d.saveSession(sender, "menu", {});
      return out([say("chat", `${prefix}Sorry, there is nothing to book on WhatsApp right now. Please call ${branch.name} on ${branch.phone}.\n${menu}`)]);
    }
    await d.saveSession(sender, "service", { branch: branchOf(branch), services });
    return out([say("chat", `${prefix}Which service would you like?\n` + services.map((x, i) => `${i + 1} ${serviceLine(x)}`).join("\n"))]);
  };
  // a numbered branch list: "· 2.4 km" when it came from a point, else the address
  const branchChoice = (list) => list.map((b, i) => `${i + 1} ${b.name}${b.km != null ? ` · ${kmText(b.km)} km` : ` (${b.address})`}`).join("\n");
  // 016: branches by straight-line distance from a point (location pin or a typed address). null = no branch has a map point.
  const fromPoint = async (point, where) => {
    const { all, inRange } = byDistance(point, await d.listBranches());
    if (!all.length) return null;
    if (inRange.length === 1) {
      const b = inRange[0];
      return showServices(b, `Your nearest branch is ${b.name} (${b.address}), ${b.km} km from ${where}.\n`);
    }
    const list = (inRange.length ? inRange : all).slice(0, 10);
    await d.saveSession(sender, "branch", { branches: list.map((b) => ({ ...branchOf(b), km: b.km })) });
    return out([say("chat", (inRange.length ? `These branches are near ${where}. Which one would you like?\n`
      : `None of our branches is close to ${where}. Here they are, nearest first:\n`) + branchChoice(list))]);
  };
  const chooseAny = async (prefix) => {
    const branches = await d.listBranches();
    if (!branches.length) return help();
    await d.saveSession(sender, "branch", { branches: branches.map(branchOf) });
    return out([say("chat", `${prefix}Please choose a branch:\n` + branchChoice(branches))]);
  };
  // A typed place: a branch name (small typos are fine) goes straight to that branch; anything else goes to Google
  // (geocoding, 016) and then the branches in range, nearest first; if Google can't place it, the full branch list.
  const fromArea = async (text) => {
    const branches = await d.listBranches();
    if (!branches.length) return help();
    const found = matchBranches(text, branches);
    if (found.length === 1) return showServices(found[0], `Your branch: ${found[0].name} (${found[0].address}).\n`);
    if (!found.length) {
      const p = d.geocode ? await d.geocode(text) : null;
      const r = p ? await fromPoint(p, "that place") : null;
      if (r) return r;
    }
    const several = found.length > 1;
    const list = several ? found : branches;
    await d.saveSession(sender, "branch", { branches: list.map(branchOf) });
    return out([say("chat", (several ? "Which of these branches do you mean?\n"
      : "Sorry, I couldn't find that place. Please choose a branch:\n") + branchChoice(list))]);
  };
  // what a booking-in-progress carries from step to step (stylist: {id, name} when the customer chose one, A2)
  const baseOf = (ctx) => ({ branch: ctx.branch, serviceId: ctx.serviceId, serviceName: ctx.serviceName, minutes: ctx.minutes,
    price: ctx.price ?? null, stylist: ctx.stylist ?? null });
  const offerTimes = async (ctx, prefix = "") => {
    const base = baseOf(ctx);
    const slots = await d.findTimes(base.serviceId, base.branch.id, customer.id, base.stylist?.id ?? null);
    if (!slots.length) {
      if (base.stylist) return stylistElsewhere(base, true, prefix);       // A2: maybe free at another branch
      await d.saveSession(sender, "menu", {});
      return out([say("slot_list", `${prefix}Sorry, ${base.branch.name} has no free times for ${base.serviceName} in the coming days. Please call ${base.branch.name} on ${base.branch.phone}.\n1 Book`)]);
    }
    await d.saveSession(sender, "slot", { ...base, slots });
    const head = prefix ? `${prefix}Here are other free times:`
      : `Here are the next free times for ${base.serviceName}${base.stylist ? ` with ${base.stylist.name}` : ""} at ${base.branch.name}:`;
    return out([say(prefix ? "slot_taken_suggestions" : "slot_list", `${head}\n${slots.map((x, i) => `${i + 1} ${x.label}`).join("\n")}`)]);
  };
  const summary = (ctx) =>
    `${ctx.serviceName} (${detailOf(ctx.minutes, ctx.price)}) at ${ctx.branch.name}, ${ctx.branch.address} — ${ctx.slot.day}, ${ctx.slot.time12} with ${ctx.slot.stylist}. Shall I book it?\n${CONFIRM_CHOICES}`;

  // ---- A2: preferred stylist ----
  const askStylist = async (base, prefix = "") => {
    const here = await d.listStylists(base.serviceId, base.branch.id, customer.id);
    if (!here.length) return offerTimes({ ...base, stylist: null }, prefix);   // nobody here does it: "no free times"
    const stylists = here.slice(0, SHOWN_STYLISTS).map((x) => ({ id: x.id, name: x.name, last: !!x.last }));
    // hereIds: everyone at this branch who does the service, also those past the 9 shown (a typed name may be one of them)
    await d.saveSession(sender, "stylist", { ...base, stylist: null, stylists, hereIds: here.map((x) => x.id) });
    return out([say("chat", `${prefix}${STYLIST_Q}\n1 Any stylist\n` +
      stylists.map((x, i) => `${i + 2} ${x.name}${x.last ? " (your last visit)" : ""}`).join("\n"))]);
  };
  /** The customer chose a stylist (tapped or typed): their times here, or where else they are free. */
  const chooseStylist = (ctx, st) => {
    const base = { ...baseOf(ctx), stylist: { id: st.id, name: st.name } };
    return (ctx.hereIds ?? []).includes(st.id) ? offerTimes(base) : stylistElsewhere(base, false);
  };
  /**
   * The chosen stylist has no free times here (worksHere) or doesn't work here: the nearest other branch where they
   * work, offer the service and are free. 1 See times there / 2 Any stylist here / 3 Choose another stylist.
   */
  const stylistElsewhere = async (base, worksHere, prefix = "") => {
    const st = base.stylist;
    const others = await d.stylistBranches(base.serviceId, st.id, customer.id, base.branch.id);
    const best = others.find((o) => o.first);
    let text, options;
    if (best) {
      const at = `${best.branch.name}${best.km != null ? ` (${kmText(best.km)} km)` : ""}`, when = `${best.first.day}, ${best.first.time12}`;
      text = worksHere ? `${st.name} has no free times at ${base.branch.name} in the coming days, but is free at ${at} from ${when}.`
        : `${st.name} works at ${at}, not at ${base.branch.name}, and is free there from ${when}.`;
      options = [["other", `See times at ${best.branch.name}`], ["any", `Any stylist at ${base.branch.name}`], ["another", "Choose another stylist"]];
    } else {
      text = worksHere || others.length ? `Sorry, ${st.name} has no free times for ${base.serviceName} in the coming days.`
        : `Sorry, ${st.name} doesn't do ${base.serviceName} at any of our branches.`;
      options = [["any", `Any stylist at ${base.branch.name}`], ["another", "Choose another stylist"]];
    }
    const lines = options.map(([, label], i) => `${i + 1} ${label}`).join("\n");
    await d.saveSession(sender, "stylist_other", { ...base, other: best ? branchOf(best.branch) : null, options: options.map(([k]) => k), lines });
    return out([say("chat", `${prefix}${text}\n${lines}`)]);
  };

  // ---- A3: after the visit ----
  /** The same closing for every star value and for Skip: only the branch's link (or none) changes it (no review gating). */
  const closing = async (appointmentId) => {
    const link = appointmentId ? await d.reviewLink(customer.id, appointmentId) : null;
    await d.saveSession(sender, "menu", {});
    return out([say("thank_you", `Thanks, ${customer.display_name}! See you next time. 💇` +
      (link ? `\nIf you have a minute, please review us on Google: ${link}` : ""))]);
  };

  // ---- unknown sender: W-03 / W-04 ----
  if (!customer) {
    if (!s || s.state !== "ask_name") {
      await d.saveSession(sender, "ask_name", { tries: 0 });
      // WhatsApp formatting (developer 2026-12-09): the question in *bold*, the privacy note in _italic_ (WhatsApp has no
      // colours or transparency; italic is the lightest look it offers)
      return { replies: [say("ask_name", d.privacyNotice
        ? `Welcome to ${d.org.name}! 👋\n_${PRIVACY_NOTE}_\n*What's your name?*`
        : `Welcome to ${d.org.name}! 👋\n*What's your name?*`)] };
    }
    const name = cleanName(rawText);
    if (name) {
      customer = await d.createCustomer(sender, name);                      // exactly one customer, created_via whatsapp (AC-16)
      return startBooking(`Thanks, ${customer.display_name}! `);            // v2: straight into booking, no menu in between
    }
    const tries = (s.context?.tries ?? 0) + 1;
    if (tries >= MAX_NAME_TRIES) {                                           // three invalid replies -> W-91
      await d.clearSession(sender);
      return { replies: [say("chat", "I can book an appointment or show your bookings. Send HI to start again, or call the salon to talk to us.")] };
    }
    await d.saveSession(sender, "ask_name", { tries });
    return { replies: [say("ask_name", "Please send just your name (1–80 characters: letters, spaces, dots, hyphens or apostrophes).")] };
  }

  // ---- known sender ----
  const cid = customer.id;
  const greet = async () => { await d.saveSession(sender, "menu", {}); return out([say("greeting", `Hi ${customer.display_name}! 👋 What would you like to do?\n${menu}`)]); };
  // CHG-1 (developer decision 2026-12-02): no cancel on WhatsApp. "Request a change" hands the booking to its branch's
  // staff: the chat shows "Needs a person" for that branch and the bot waits (as for "talk to a person").
  const askStaff = async (b) => {
    await d.saveSession(sender, "menu", {});
    return { ...out([say("chat", `Thanks! I've asked the ${b.branch} team to help you change your ${b.service} on ${b.when}. ` +
      `Someone will reply here shortly. You can also call ${b.branch} on ${b.phone}.`)]), needsPerson: { branchId: b.branchId } };
  };
  const requestChange = async () => {
    const list = await d.myBookings(cid);
    if (!list.length) {
      await d.saveSession(sender, "menu", {});
      return out([say("chat", "You have no upcoming bookings to change.\n1 Book")]);
    }
    if (list.length === 1) return askStaff(list[0]);
    await d.saveSession(sender, "change_pick", { bookings: list.map((b) => ({ id: b.id, label: b.label })) });
    return out([say("chat", "Which booking would you like to change?\n" + list.map((b, i) => `${i + 1} ${b.label}`).join("\n"))]);
  };
  const mine = async () => {
    const list = await d.myBookings(cid);
    if (!list.length) { await d.saveSession(sender, "menu", {}); return out([say("chat", "You have no upcoming bookings.\n1 Book")]); }
    await d.saveSession(sender, "bookings", {});
    return out([say("chat", `Your upcoming bookings:\n${list.map((b) => b.label).join("\n")}\n1 Book\n2 Request a change`)]);
  };

  // W-41: while waiting for the optional comment, ANY text is the comment (it may well contain "change" or "hi")
  if (s?.state === "feedback_comment") {
    const ctx = s.context ?? {};
    if (t !== "1" && !/^no\b/.test(t)) await d.saveComment(cid, ctx.appointmentId, String(rawText ?? "").trim());
    return closing(ctx.appointmentId);                                       // A3: then the Google review link
  }

  // words that work in any step ("cancel" on the summary means: don't book this one)
  const cancelAtSummary = s?.state === "confirm" && t === "cancel";
  if (!cancelAtSummary && /\b(cancel|change|reschedule)\b/.test(t)) return requestChange();
  // these words work at any time, also as the first message of a new chat
  if (t === "help") return help();
  if (t === "book") return startBooking();
  if (t === "my bookings" || t === "bookings") return mine();
  if (!s || ["hi", "hello", "hey", "hii", "start", "restart", "menu"].includes(t)) return greet();
  const ctx = s.context ?? {};

  switch (s.state) {
    case "menu": {
      if (t === "1") return startBooking();
      if (t === "2") return mine();
      if (t === "3") return help();
      return out([say("chat", `Sorry, I didn't get that.\n${menu}`)]);
    }
    case "bookings": {                                                       // after "My bookings"
      if (t === "1") return startBooking();
      if (t === "2") return requestChange();
      return out([say("chat", "Please reply 1 to book or 2 to request a change.\n1 Book\n2 Request a change")]);
    }
    case "booked": {                                                         // right after a booking
      if (t === "1") return startBooking();
      if (t === "2") return mine();
      if (t === "3") return requestChange();
      return out([say("chat", `Sorry, I didn't get that.\n${menu}`)]);
    }
    case "change_pick": {
      const i = pick(t, (ctx.bookings ?? []).length);
      if (i < 0) return out([say("chat", "Please reply with the number of the booking:\n" + ctx.bookings.map((b, n) => `${n + 1} ${b.label}`).join("\n"))]);
      const b = (await d.myBookings(cid)).find((x) => x.id === ctx.bookings[i].id);
      return b ? askStaff(b) : requestChange();                              // gone meanwhile: ask again from the fresh list
    }
    case "gender": {
      const g = GENDER_WORDS[t];
      if (!g) return out([say("chat", `Please reply with 1, 2 or 3.\n${GENDER_Q}`)]);
      await d.saveGender(cid, g);                                            // asked once: saved on the customer
      customer = { ...customer, gender: g };
      return askArea();
    }
    case "area": {
      if (extra.location) return (await fromPoint(extra.location, "your location")) ?? chooseAny("");
      const list = ctx.branches ?? [];
      const i = pick(t, list.length + (ctx.more ? 1 : 0));                   // tapped (or typed) a branch number
      if (ctx.more && (i === list.length || ["more", "more branches"].includes(t))) return askArea("", (ctx.offset ?? 0) + BRANCH_PAGE);
      if (i >= 0) return showServices(list[i], `Your branch: ${list[i].name} (${list[i].address}).\n`);
      return fromArea(rawText);                                              // the typed area is matched, never stored
    }
    case "branch": {
      if (extra.location) return (await fromPoint(extra.location, "your location")) ?? chooseAny("");
      const list = ctx.branches ?? [];
      const i = pick(t, list.length);
      if (i >= 0) return showServices(list[i], `Your branch: ${list[i].name} (${list[i].address}).\n`);
      if (!/^\d+$/.test(t)) {                                                // they typed a branch name or a place instead
        const again = matchBranches(rawText, await d.listBranches());
        if (again.length === 1) return showServices(again[0], `Your branch: ${again[0].name} (${again[0].address}).\n`);
        const p = !again.length && d.geocode ? await d.geocode(rawText) : null;
        const r = p ? await fromPoint(p, "that place") : null;
        if (r) return r;
      }
      return out([say("chat", "Please reply with the number of a branch:\n" + branchChoice(list))]);
    }
    case "service": {
      const i = pick(t, ctx.services.length);
      if (i < 0) return out([say("chat", "Please reply with the number of a service:\n" + ctx.services.map((x, n) => `${n + 1} ${serviceLine(x)}`).join("\n"))]);
      const svc = ctx.services[i];
      return askStylist({ branch: ctx.branch, serviceId: svc.id, serviceName: svc.name, minutes: svc.minutes, price: svc.price ?? null });
    }
    case "stylist": {                                                        // A2: "Do you have a preferred stylist?"
      const list = ctx.stylists ?? [];
      const i = pick(t, list.length + 1);
      if (i === 0 || ANY_STYLIST.test(t)) return offerTimes({ ...baseOf(ctx), stylist: null });
      if (i > 0) return chooseStylist(ctx, list[i - 1]);
      const found = matchStylists(rawText, await d.allStylists());          // a typed name: any stylist of the salon
      if (found.length === 1) return chooseStylist(ctx, found[0]);
      if (!found.length) return askStylist(baseOf(ctx), "Sorry, I couldn't find a stylist with that name. ");
      const several = found.slice(0, SHOWN_STYLISTS).map((x) => ({ id: x.id, name: x.name }));
      await d.saveSession(sender, "stylist", { ...ctx, stylists: several });
      return out([say("chat", "Which one do you mean?\n1 Any stylist\n" + several.map((x, n) => `${n + 2} ${x.name}`).join("\n"))]);
    }
    case "stylist_other": {                                                  // A2: the stylist is free at another branch (or nowhere)
      const options = ctx.options ?? [];
      const what = options[pick(t, options.length)];
      if (what === "other" && ctx.other) return offerTimes({ ...baseOf(ctx), branch: ctx.other });
      if (what === "any") return offerTimes({ ...baseOf(ctx), stylist: null });
      if (what === "another") return askStylist({ ...baseOf(ctx), stylist: null });
      return out([say("chat", `Please reply with a number:\n${ctx.lines ?? ""}`)]);
    }
    case "slot": {
      const i = pick(t, ctx.slots.length);
      if (i < 0) return out([say("chat", "Please reply with the number of a time, or send HI to start again.")]);
      const next = { ...baseOf(ctx), slot: ctx.slots[i] };
      await d.saveSession(sender, "confirm", next);
      return out([say("summary", summary(next))]);
    }
    case "confirm": {
      if (["2", "other times", "other"].includes(t)) return offerTimes(ctx);
      if (["3", "not now", "cancel", "no"].includes(t)) {
        await d.saveSession(sender, "menu", {});
        return out([say("chat", `OK, nothing is booked. What would you like to do?\n${menu}`)]);
      }
      if (!["1", "confirm", "yes", "ok"].includes(t)) return out([say("chat", `Please reply 1 to book it, 2 for other times or 3 for not now.\n${CONFIRM_CHOICES}`)]);
      const slot = ctx.slot;
      try {
        const done = await d.book(cid, slot, ctx.serviceId);
        await d.saveSession(sender, "booked", {});
        return out([say("confirmation", `You're booked! ✅ ${ctx.serviceName} (${detailOf(ctx.minutes, done.price ?? ctx.price)}), ${done.when} at ${done.branch} with ${done.stylist}.\n📍 ${done.address} ${done.map_url}\nNeed to change it? Tap Request a change, or call ${done.branch} on ${done.phone}.\n1 Book another\n2 My bookings\n3 Request a change`)]);
      } catch (e) {
        if (e.name === "STAFF_CONFLICT" && e.details?.already_booked) {       // W-14: a double tap
          await d.saveSession(sender, "menu", {});
          return out([say("already_booked", `You're already booked for ${slot.label}. ✅\n2 My bookings`)]);
        }
        if (e.name === "WHATSAPP_BOOKING_LIMIT") {
          const c = await d.contact(cid);
          await d.saveSession(sender, "menu", {});
          return out([say("chat", `You already have 3 upcoming bookings. Please call ${c.name} on ${c.phone} to book more.`)]);
        }
        if (!SENTENCE[e.name]) throw e;                                       // a real bug: not hidden behind a friendly sentence
        if (!FRESH_OTHERS.has(e.name)) {                                      // other times would not fix it: back to the menu
          await d.saveSession(sender, "menu", {});
          return out([say("chat", `${SENTENCE[e.name]}\n${menu}`)]);
        }
        return offerTimes(ctx, `${SENTENCE[e.name]} `);                       // W-13: nothing saved, fresh list
      }
    }
    // ---- A3: after the visit (whatsapp-feedback.js asked "How would you rate <stylist>?"): stars -> optional comment
    //      -> the closing with the Google link; Skip -> the same closing. Anything else: answered normally, the
    //      question lapses. Also answers a D13-W request (2026-11-26), whose context has only the appointmentId ----
    case "feedback": {
      const stars = starsOf(t);
      if (stars === null) {
        if (/^\d{1,2}$/.test(t)) return out([say("feedback_request", `Please choose a rating:\n${RATING_CHOICES}`)]);
        return greet();
      }
      if (stars === 0) return closing(ctx.appointmentId);
      const saved = await d.saveRating(cid, ctx.appointmentId, stars);
      if (!saved) { await d.saveSession(sender, "menu", {}); return out([say("chat", `Thanks, ${customer.display_name}! This visit already has a rating.\n${menu}`)]); }
      await d.saveSession(sender, "feedback_comment", { appointmentId: ctx.appointmentId });
      return out([say("chat", "Thank you! Anything you'd like to add? (optional)\n1 No, that's all")]);
    }
    default:
      return greet();                                                        // includes sessions left in the old "day" step
  }
}
