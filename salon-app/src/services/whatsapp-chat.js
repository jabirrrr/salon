// The WhatsApp chat engine (PRD §22, states W-01 … W-91). No database, no network, no clock of its own:
// everything it needs comes in through `d` (see whatsapp-db.js for the real one), so it can be tested without Meta.
// Replies are short plain text; the customer answers with a number or a word. Numbered choices at the end of a reply
// are sent as WhatsApp buttons or a list by whatsapp-sender.js (KAP-2), with the numbers as ids: keep them "N Label".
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
// D13 rating list (also sent by whatsapp-feedback.js): row 1 = 5 stars … row 5 = 1 star
export const RATING_LABELS = ["★★★★★ Excellent", "★★★★ Good", "★★★ OK", "★★ Poor", "★ Bad"];
const RATING_STARS = [5, 4, 3, 2, 1];
const pick = (t, n) => { const m = /^\s*(\d{1,2})\s*$/.exec(t); const i = m ? Number(m[1]) : NaN; return i >= 1 && i <= n ? i - 1 : -1; };

/**
 * One incoming message -> { customerId?, replies: [{ kind, text }] }. Saves the sender's state through d.saveSession.
 * d: { org:{name}, realNow(), loadSession(sender), saveSession(sender, state, context), clearSession(sender),
 *      findCustomer(sender), createCustomer(sender, name), listServices(), dayOptions(), findSlots(serviceId, date),
 *      book(customerId, slot, serviceId), myBookings(customerId), contact(customerId) }
 */
export async function handleMessage(d, sender, rawText) {
  const t = norm(rawText);
  const say = (kind, text) => ({ kind, text });
  const customer = await d.findCustomer(sender);
  let s = await d.loadSession(sender);
  // idle: start again (nothing booked is lost). Not for the after-visit rating: customers answer it hours later.
  if (s && !String(s.state).startsWith("feedback") && d.realNow() - new Date(s.updated_at) > IDLE_MS) s = null;

  // ---- unknown sender: W-03 / W-04 ----
  if (!customer) {
    if (!s || s.state !== "ask_name") {
      await d.saveSession(sender, "ask_name", { tries: 0 });
      const welcome = say("ask_name", `Welcome to ${d.org.name}! What's your name?`);
      return { replies: d.privacyNotice ? [say("privacy_notice", privacyNotice(d.org.name)), welcome] : [welcome] };
    }
    const name = cleanName(rawText);
    if (name) {
      const created = await d.createCustomer(sender, name);                 // exactly one customer, created_via whatsapp (AC-16)
      await d.saveSession(sender, "menu", {});
      return { customerId: created.id, replies: [say("greeting", `Thanks, ${created.display_name}! What would you like to do?\n${menu}`)] };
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
  const out = (replies) => ({ customerId: cid, replies });
  const greet = async () => { await d.saveSession(sender, "menu", {}); return out([say("greeting", `Hi ${customer.display_name}! 👋 What would you like to do?\n${menu}`)]); };
  const help = async () => {
    const c = await d.contact(cid);
    await d.saveSession(sender, "menu", {});
    return out([say("chat", `I can book an appointment or show your bookings. Tap Book to start, or call ${c.name} on ${c.phone} to talk to us.\n${menu}`)]);
  };
  const change = async () => {
    const c = await d.contact(cid);
    await d.saveSession(sender, "menu", {});
    return out([say("chat", `To change or cancel, please call ${c.name} on ${c.phone}. The team will sort it out for you.\n1 Book something else`)]);
  };
  const mine = async () => {
    const list = await d.myBookings(cid);
    await d.saveSession(sender, "menu", {});
    return out([say("chat", (list.length ? `Your upcoming bookings:\n${list.join("\n")}` : "You have no upcoming bookings.") + "\n1 Book\n2 Change or cancel")]);
  };
  const startBooking = async () => {
    const services = await d.listServices();
    if (!services.length) return help();
    await d.saveSession(sender, "service", { services });
    return out([say("chat", "Which service would you like?\n" + services.map((x, i) => `${i + 1} ${x.name} · ${x.minutes} min`).join("\n"))]);
  };
  const offerSlots = async (ctx, prefix = "") => {
    let date = ctx.date;
    let slots = await d.findSlots(ctx.serviceId, date);
    let note = "";
    if (!slots.length && ctx.canFallback && ctx.nextDate) {                  // W-09: nothing today -> tomorrow
      date = ctx.nextDate; slots = await d.findSlots(ctx.serviceId, date);
      note = "Sorry, we're fully booked today. Tomorrow's free times:";
    }
    if (!slots.length) {
      const c = await d.contact(cid);
      await d.saveSession(sender, "menu", {});
      return out([say("slot_list", `${prefix}Sorry, we have no free times then. Please choose another day or call ${c.name} on ${c.phone}.\n1 Book`)]);
    }
    await d.saveSession(sender, "slot", { ...ctx, date, slots });
    const head = prefix ? `${prefix}Here are other free times:` : note || `Here are the next free times for ${ctx.serviceName}:`;
    return out([say(prefix ? "slot_taken_suggestions" : "slot_list", `${head}\n${slots.map((x, i) => `${i + 1} ${x.label}`).join("\n")}`)]);
  };

  // W-41: while waiting for the optional comment, ANY text is the comment (it may well contain "change" or "hi")
  if (s?.state === "feedback_comment") {
    const ctx = s.context ?? {};
    if (t !== "1" && !/^no\b/.test(t)) await d.saveComment(cid, ctx.appointmentId, String(rawText ?? "").trim());
    await d.saveSession(sender, "menu", {});
    return out([say("thank_you", `Thanks, ${customer.display_name}! See you next time. 💇`)]);
  }

  // words that work in any step
  if (/\b(cancel|change|reschedule)\b/.test(t)) return change();
  if (!s || ["hi", "hello", "hey", "hii", "start", "restart", "menu"].includes(t)) return greet();
  if (t === "help") return help();
  if (t === "book") return startBooking();
  if (t === "my bookings" || t === "bookings") return mine();
  const ctx = s.context ?? {};

  switch (s.state) {
    case "menu": {
      if (t === "1") return startBooking();
      if (t === "2") return mine();
      if (t === "3") return help();
      return out([say("chat", `Sorry, I didn't get that.\n${menu}`)]);
    }
    case "service": {
      const i = pick(t, ctx.services.length);
      if (i < 0) return out([say("chat", "Please reply with the number of a service:\n" + ctx.services.map((x, n) => `${n + 1} ${x.name}`).join("\n"))]);
      const days = await d.dayOptions();
      await d.saveSession(sender, "day", { serviceId: ctx.services[i].id, serviceName: ctx.services[i].name, days });
      return out([say("chat", "Which day?\n" + days.map((x, n) => `${n + 1} ${x.label}`).join("\n"))]);
    }
    case "day": {
      const i = pick(t, ctx.days.length);
      if (i < 0) return out([say("chat", "Please reply with the number of a day:\n" + ctx.days.map((x, n) => `${n + 1} ${x.label}`).join("\n"))]);
      return offerSlots({ serviceId: ctx.serviceId, serviceName: ctx.serviceName, date: ctx.days[i].date, canFallback: i === 0, nextDate: ctx.days[1]?.date });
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
    case "slot": {
      const i = pick(t, ctx.slots.length);
      if (i < 0) return out([say("chat", "Please reply with the number of a time, or send HI to start again.")]);
      const slot = ctx.slots[i];
      try {
        const done = await d.book(cid, slot, ctx.serviceId);
        await d.saveSession(sender, "menu", {});
        return out([say("confirmation", `You're booked! ✅ ${ctx.serviceName}, ${done.when} at ${done.branch} with ${done.stylist}.\n📍 ${done.address} ${done.map_url}\nTo change or cancel, please call ${done.branch} on ${done.phone}.\n1 Book another\n2 My bookings`)]);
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
        return offerSlots({ ...ctx, canFallback: false }, `${SENTENCE[e.name]} `);   // W-13: nothing saved, fresh list
      }
    }
    default:
      return greet();
  }
}
