// The WhatsApp chat engine (PRD §22, states W-01 … W-91). No database, no network, no clock of its own:
// everything it needs comes in through `d` (see whatsapp-db.js for the real one), so it can be tested without Meta.
// Replies are short plain text; the customer answers with a number or a word. Numbered choices at the end of a reply
// are sent as WhatsApp buttons or a list by whatsapp-sender.js (KAP-2), with the numbers as ids: keep them "N Label".
//
// Booking flow v2 (developer decision 2026-11-27, migration 011): name (new customers) -> gender, asked once and saved
// (only filters the service list) -> area (typed, matched to the branches' areas, never stored) -> nearest branch ->
// service -> the next free times at that branch -> summary -> 1 Confirm / 2 Other times / 3 Not now.
import { byDistance } from "./geo.js";
export const IDLE_MS = 30 * 60 * 1000;          // PRD §22.1 (proposal): 30 minutes idle -> start again
export const MAX_NAME_TRIES = 3;
const NAME_RE = /^\p{L}[\p{L}\p{M} .'’-]{0,79}$/u;

// Privacy notice (DRAFT, W-LIVE, project-docs/whatsapp-privacy-notice-draft.md): sent before the name question only
// when the door is open to everyone (d.privacyNotice true). Change the wording there and here together.
export const privacyNotice = (salon) =>
  `🔒 Before we start: ${salon} keeps your WhatsApp number, your name and your bookings so we can manage your appointments. ` +
  "We use them only for that. We don't sell them or send you marketing. To see or delete your details, call us or tell us at the desk. " +
  "Carrying on means you're OK with this.";

export const cleanName =(t) => { const s = String(t ?? "").trim().replace(/\s+/g, " "); return NAME_RE.test(s) ? s : null; };
const norm = (t) => String(t ?? "").trim().toLowerCase().replace(/[.!]+$/, "");

// ---- area matching (pure, exported for tests) ----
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
/** A small typo is fine: up to 1 wrong letter for areas of 4–6 letters, up to 2 for 7 or more, none below 4. */
const typoAllowance = (len) => (len >= 7 ? 2 : len >= 4 ? 1 : 0);
/**
 * The branches whose area list contains the typed area. Exact matches (after normArea) win; only if there is none,
 * areas within the typo allowance count. branches: [{ id, name, address, areas: [text] }].
 */
export function matchBranches(input, branches) {
  const q = normArea(input);
  if (q.length < 2 || q.length > 40) return [];
  const areasOf = (b) => (b.areas ?? []).map(normArea).filter(Boolean);
  const exact = branches.filter((b) => areasOf(b).includes(q));
  if (exact.length) return exact;
  return branches.filter((b) => areasOf(b).some((a) => {
    const k = typoAllowance(a.length);
    return k > 0 && Math.abs(a.length - q.length) <= k && editDistance(a, q) <= k;
  }));
}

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
const GENDER_Q = "Which services should I show you?\n1 Men\n2 Women\n3 Show all";
const GENDER_WORDS = { 1: "men", men: "men", man: "men", male: "men", 2: "women", women: "women", woman: "women", female: "women", ladies: "women", 3: "all", all: "all", "show all": "all" };
// 2026-11-28 (developer): the branches come as a tap-to-choose list under this question; typing an area still works.
// 2026-12-01 (developer): or send a location pin / type an address -> nearest branches within their range (016).
const AREA_Q = "Which area are you in? Send your location (📎 → Location), choose your branch, or type your area or address (for example Selaiyur or Pammal).";
// "Not now", not "Cancel" (developer decision 2026-12-03): customers can't cancel bookings on WhatsApp (CHG-1)
const CONFIRM_CHOICES = "1 Confirm\n2 Other times\n3 Not now";
// D13 rating list (also sent by whatsapp-feedback.js): row 1 = 5 stars … row 5 = 1 star
export const RATING_LABELS = ["★★★★★ Excellent", "★★★★ Good", "★★★ OK", "★★ Poor", "★ Bad"];
const RATING_STARS = [5, 4, 3, 2, 1];
const pick = (t, n) => { const m = /^\s*(\d{1,2})\s*$/.exec(t); const i = m ? Number(m[1]) : NaN; return i >= 1 && i <= n ? i - 1 : -1; };
const branchOf = (b) => ({ id: b.id, name: b.name, address: b.address, phone: b.phone ?? "" });

/**
 * One incoming message -> { customerId?, replies: [{ kind, text }] }. Saves the sender's state through d.saveSession.
 * d: { org:{name}, realNow(), loadSession(sender), saveSession(sender, state, context), clearSession(sender),
 *      findCustomer(sender) -> {id, display_name, gender}, createCustomer(sender, name), saveGender(customerId, gender),
 *      listBranches() -> [{id, name, address, phone, areas}], listServices(gender),
 *      findTimes(serviceId, branchId, customerId) -> [{branch_id, stylist_id, stylist, date, time, day, time12, label}],
 *      book(customerId, slot, serviceId), myBookings(customerId), contact(customerId), saveRating, saveComment }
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
  const askArea = async (prefix = "") => {
    // The branches as numbered choices (WhatsApp shows them as a list button: one tap, no typing). At most 10 rows.
    const branches = (await d.listBranches()).slice(0, 10);
    await d.saveSession(sender, "area", { branches: branches.map((b) => ({ ...branchOf(b), areas: b.areas ?? [] })) });
    return out([say("chat", `${prefix}${AREA_Q}` + (branches.length ? "\n" + branches.map((b, i) => `${i + 1} ${b.name}`).join("\n") : ""))]);
  };
  const startBooking = (prefix = "") => (customer.gender ? askArea(prefix) : askGender(prefix));
  const showServices = async (branch, prefix = "") => {
    const services = await d.listServices(customer.gender ?? "all", branch.id);
    if (!services.length) {
      await d.saveSession(sender, "menu", {});
      return out([say("chat", `${prefix}Sorry, there is nothing to book on WhatsApp right now. Please call ${branch.name} on ${branch.phone}.\n${menu}`)]);
    }
    await d.saveSession(sender, "service", { branch: branchOf(branch), services });
    return out([say("chat", `${prefix}Which service would you like?\n` + services.map((x, i) => `${i + 1} ${x.name} · ${x.minutes} min`).join("\n"))]);
  };
  const branchChoice = (list, withAreas) => list.map((b, i) =>
    `${i + 1} ${b.name}${withAreas ? (b.areas?.length ? ` (${b.areas.join(", ")})` : "") : b.km != null ? ` · ${b.km} km` : ` (${b.address})`}`).join("\n");
  // 016: branches by straight-line distance from a point (location pin or a typed address). null = no branch has a map point.
  const fromPoint = async (point, where) => {
    const { all, inRange } = byDistance(point, await d.listBranches());
    if (!all.length) return null;
    if (inRange.length === 1) {
      const b = inRange[0];
      return showServices(b, `Your nearest branch is ${b.name} (${b.address}), ${b.km} km from ${where}.\n`);
    }
    const list = (inRange.length ? inRange : all).slice(0, 10);
    await d.saveSession(sender, "branch", { branches: list.map((b) => ({ ...branchOf(b), areas: b.areas ?? [], km: b.km })), withAreas: false });
    return out([say("chat", (inRange.length ? `These branches are near ${where}. Which one would you like?\n`
      : `None of our branches is close to ${where}. Here they are, nearest first:\n`) + branchChoice(list, false))]);
  };
  const chooseAny = async (prefix) => {
    const branches = await d.listBranches();
    if (!branches.length) return help();
    await d.saveSession(sender, "branch", { branches: branches.map((b) => ({ ...branchOf(b), areas: b.areas ?? [] })), withAreas: true });
    return out([say("chat", `${prefix}Please choose a branch:\n` + branchChoice(branches, true))]);
  };
  const fromArea = async (text) => {
    const branches = await d.listBranches();
    if (!branches.length) return help();
    const found = matchBranches(text, branches);
    if (found.length === 1) return showServices(found[0], `Your nearest branch is ${found[0].name} (${found[0].address}).\n`);
    if (!found.length) {                                                      // not an area we list: ask Google where it is (016)
      const p = d.geocode ? await d.geocode(text) : null;
      const r = p ? await fromPoint(p, "that address") : null;
      if (r) return r;
    }
    const several = found.length > 1;
    const list = several ? found : branches;
    await d.saveSession(sender, "branch", { branches: list.map((b) => ({ ...branchOf(b), areas: b.areas ?? [] })), withAreas: !several });
    return out([say("chat", (several ? "These branches serve that area. Which one would you like?\n"
      : "Sorry, I couldn't find a branch for that area. Please choose a branch:\n") + branchChoice(list, !several))]);
  };
  const offerTimes = async (ctx, prefix = "") => {
    const base = { branch: ctx.branch, serviceId: ctx.serviceId, serviceName: ctx.serviceName, minutes: ctx.minutes };
    const slots = await d.findTimes(base.serviceId, base.branch.id, customer.id);
    if (!slots.length) {
      await d.saveSession(sender, "menu", {});
      return out([say("slot_list", `${prefix}Sorry, ${base.branch.name} has no free times for ${base.serviceName} in the coming days. Please call ${base.branch.name} on ${base.branch.phone}.\n1 Book`)]);
    }
    await d.saveSession(sender, "slot", { ...base, slots });
    const head = prefix ? `${prefix}Here are other free times:` : `Here are the next free times for ${base.serviceName} at ${base.branch.name}:`;
    return out([say(prefix ? "slot_taken_suggestions" : "slot_list", `${head}\n${slots.map((x, i) => `${i + 1} ${x.label}`).join("\n")}`)]);
  };
  const summary = (ctx) =>
    `${ctx.serviceName} (${ctx.minutes} min) at ${ctx.branch.name}, ${ctx.branch.address} — ${ctx.slot.day}, ${ctx.slot.time12} with ${ctx.slot.stylist}. Shall I book it?\n${CONFIRM_CHOICES}`;

  // ---- unknown sender: W-03 / W-04 ----
  if (!customer) {
    if (!s || s.state !== "ask_name") {
      await d.saveSession(sender, "ask_name", { tries: 0 });
      const welcome = say("ask_name", `Welcome to ${d.org.name}! What's your name?`);
      return { replies: d.privacyNotice ? [say("privacy_notice", privacyNotice(d.org.name)), welcome] : [welcome] };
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
    await d.saveSession(sender, "menu", {});
    return out([say("thank_you", `Thanks, ${customer.display_name}! See you next time. 💇`)]);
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
      const i = pick(t, list.length);                                        // tapped (or typed) a branch number
      if (i >= 0) return showServices(list[i], `Your branch: ${list[i].name} (${list[i].address}).\n`);
      return fromArea(rawText);                                              // the typed area is matched, never stored
    }
    case "branch": {
      if (extra.location) return (await fromPoint(extra.location, "your location")) ?? chooseAny("");
      const list = ctx.branches ?? [];
      const i = pick(t, list.length);
      if (i >= 0) return showServices(list[i], `Your branch: ${list[i].name} (${list[i].address}).\n`);
      const again = matchBranches(rawText, await d.listBranches());          // they typed another area instead
      if (again.length === 1) return showServices(again[0], `Your nearest branch is ${again[0].name} (${again[0].address}).\n`);
      return out([say("chat", "Please reply with the number of a branch:\n" + branchChoice(list, ctx.withAreas))]);
    }
    case "service": {
      const i = pick(t, ctx.services.length);
      if (i < 0) return out([say("chat", "Please reply with the number of a service:\n" + ctx.services.map((x, n) => `${n + 1} ${x.name}`).join("\n"))]);
      const svc = ctx.services[i];
      return offerTimes({ branch: ctx.branch, serviceId: svc.id, serviceName: svc.name, minutes: svc.minutes });
    }
    case "slot": {
      const i = pick(t, ctx.slots.length);
      if (i < 0) return out([say("chat", "Please reply with the number of a time, or send HI to start again.")]);
      const next = { branch: ctx.branch, serviceId: ctx.serviceId, serviceName: ctx.serviceName, minutes: ctx.minutes, slot: ctx.slots[i] };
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
        return out([say("confirmation", `You're booked! ✅ ${ctx.serviceName}, ${done.when} at ${done.branch} with ${done.stylist}.\n📍 ${done.address} ${done.map_url}\nNeed to change it? Tap Request a change, or call ${done.branch} on ${done.phone}.\n1 Book another\n2 My bookings\n3 Request a change`)]);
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
    // ---- after the visit, star rating (D13-W). No longer started since D13-G (Google link instead); kept so a rating
    //      request already sent on 2026-11-26 can still be answered ----
    case "feedback": {
      const i = pick(t, RATING_STARS.length);
      if (i < 0) return out([say("feedback_request", "Please choose a rating:\n" + RATING_LABELS.map((x, n) => `${n + 1} ${x}`).join("\n"))]);
      const saved = await d.saveRating(cid, ctx.appointmentId, RATING_STARS[i]);
      if (!saved) { await d.saveSession(sender, "menu", {}); return out([say("chat", `Thanks, ${customer.display_name}! This visit already has a rating.\n${menu}`)]); }
      await d.saveSession(sender, "feedback_comment", { appointmentId: ctx.appointmentId });
      return out([say("chat", "Thank you! Anything you'd like to add? (optional)\n1 No, that's all")]);
    }
    default:
      return greet();                                                        // includes sessions left in the old "day" step
  }
}
