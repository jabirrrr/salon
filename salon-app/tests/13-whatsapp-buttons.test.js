// Buttons (decision KAP-2): numbered choices at the end of a reply become WhatsApp buttons or a list whose ids are the
// same numbers, so a tap means exactly what typing the number meant. No network, no database.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.TEST_DATABASE_URL ||= "postgres://unused";
const { toInteractive, toLinkButton } = await import("../src/services/whatsapp-sender.js");

test("main menu → 3 reply buttons with ids 1–3; the '(Reply with a number)' hint is dropped", () => {
  const i = toInteractive("Hi Asha! 👋 What would you like to do?\n1 Book\n2 My bookings\n3 Help\n(Reply with a number)");
  assert.equal(i.type, "button");
  assert.equal(i.body.text, "Hi Asha! 👋 What would you like to do?");
  assert.deepEqual(i.action.buttons.map((b) => [b.reply.id, b.reply.title]), [["1", "Book"], ["2", "My bookings"], ["3", "Help"]]);
});

test("5 days → a list (more than 3 choices), ids 1–5", () => {
  const i = toInteractive("Which day?\n1 Today (Sun 29 Nov)\n2 Tomorrow (Mon 30 Nov)\n3 Tue 1 Dec\n4 Wed 2 Dec\n5 Thu 3 Dec");
  assert.equal(i.type, "list");
  assert.equal(i.action.button, "Choose");
  const rows = i.action.sections[0].rows;
  assert.deepEqual(rows.map((r) => r.id), ["1", "2", "3", "4", "5"]);
  assert.equal(rows[0].title, "Today (Sun 29 Nov)");
});

test("time labels: time · branch · stylist as the title, address as the description, within WhatsApp's limits", () => {
  const i = toInteractive("Here are the next free times for Haircut:\n1 09:00 · East · ST4 (14 East Street, Chennai)\n2 09:30 · West · ST5 (22 West Road, Chennai)");
  assert.equal(i.type, "list");                                           // labels longer than 20 → not buttons
  const r = i.action.sections[0].rows[0];
  assert.equal(r.title, "09:00 · East · ST4");
  assert.equal(r.description, "14 East Street, Chennai");
  for (const x of i.action.sections[0].rows) { assert.ok(x.title.length <= 24); assert.ok((x.description ?? "").length <= 72); }
});

test("flow v2: gender and summary → 3 buttons; time list → list rows titled day · time, the stylist as the description", () => {
  const g = toInteractive("Thanks, Priya! To show you the right services: are you a man or a woman?\n1 Man\n2 Woman\n3 Other");
  assert.equal(g.type, "button");
  assert.deepEqual(g.action.buttons.map((b) => [b.reply.id, b.reply.title]), [["1", "Man"], ["2", "Woman"], ["3", "Other"]]);
  const s = toInteractive("Haircut (45 min) at South, 3 Demo Lane, Southside — Sun 29 Nov, 6:30 PM with ST3. Shall I book it?\n1 Confirm\n2 Other times\n3 Cancel");
  assert.equal(s.type, "button"); assert.match(s.body.text, /Shall I book it\?$/);
  assert.deepEqual(s.action.buttons.map((b) => b.reply.title), ["Confirm", "Other times", "Cancel"]);
  const lines = Array.from({ length: 10 }, (_, k) => `${k + 1} Mon 30 Nov · ${k + 1}:00 PM · ST3`);
  const t = toInteractive("Here are the next free times for Haircut at South:\n" + lines.join("\n"));
  assert.equal(t.type, "list");
  const rows = t.action.sections[0].rows;
  assert.equal(rows.length, 10);
  assert.deepEqual([rows[9].title, rows[9].description], ["Mon 30 Nov · 10:00 PM", "ST3"]);
  for (const x of rows) assert.ok(x.title.length <= 24);
  const b = toInteractive("Sorry, I couldn't find that place. Please choose a branch:\n1 Chrompet (2 Sample Road, Chrompet, Chennai 600044)\n2 Pallavaram (4 Model Street, Pallavaram)");
  assert.deepEqual([b.action.sections[0].rows[0].title, b.action.sections[0].rows[0].description], ["Chrompet", "2 Sample Road, Chrompet, Chennai 600044"]);
});

test("booking confirmation keeps all its text in the body and offers 2 buttons", () => {
  const i = toInteractive("You're booked! ✅ Haircut, Mon 30 Nov, 09:00 at East with ST4.\n📍 14 East Street https://maps.example\nTo change or cancel, please call East on +91 90000 00001.\n1 Book another\n2 My bookings");
  assert.equal(i.type, "button");
  assert.match(i.body.text, /You're booked!/); assert.match(i.body.text, /please call East/);
  assert.deepEqual(i.action.buttons.map((b) => b.reply.title), ["Book another", "My bookings"]);
});

test("Part A lists: service lines with prices, the stylist question, More branches, the rating question, stylist elsewhere", () => {
  // A1 (audit 2026-12-04): every row alike — the service as the title, minutes and price under it
  const svc = toInteractive("Which service would you like?\n1 Beard trim (20 min · ₹150)\n2 Hair colour – Women (120 min · ₹1,800)\n3 Haircut – Men (45 min · ₹400)");
  assert.equal(svc.type, "list");
  assert.deepEqual(svc.action.sections[0].rows.map((r) => [r.id, r.title, r.description]),
    [["1", "Beard trim", "20 min · ₹150"], ["2", "Hair colour – Women", "120 min · ₹1,800"], ["3", "Haircut – Men", "45 min · ₹400"]]);
  // A2: Any stylist first, then the branch's stylists (a list, as one label is over 20 letters)
  const st = toInteractive("Do you have a preferred stylist? Choose one, or type their name.\n1 Any stylist\n2 ST2 (your last visit)\n3 ST1");
  assert.equal(st.type, "list");
  assert.deepEqual(st.action.sections[0].rows.map((r) => r.title), ["Any stylist", "ST2 (your last visit)", "ST1"]);
  const other = toInteractive("ST2 has no free times at Chrompet in the coming days, but is free at Anna Nagar (16 km) from Tue 1 Dec, 10:00 AM.\n1 See times at Anna Nagar\n2 Any stylist at Chrompet\n3 Choose another stylist");
  assert.deepEqual(other.action.sections[0].rows.map((r) => r.title), ["See times at Anna Nagar", "Any stylist at Chrompet", "Choose another stylist"]);
  // A4: 9 branches + "10 More branches" = WhatsApp's 10 rows
  const area = toInteractive("Which area are you in?\n" + Array.from({ length: 9 }, (_, k) => `${k + 1} Branch ${k + 1}`).join("\n") + "\n10 More branches");
  assert.equal(area.action.sections[0].rows.length, 10);
  assert.deepEqual(area.action.sections[0].rows[9], { id: "10", title: "More branches" });
  // A3: the thank-you stays the body; 5 star rows and Skip
  const r = toInteractive("Thanks for visiting Chrompet, Asha! We hope you loved your Haircut – Men with ST2. 💇\nHow would you rate ST2?\n1 ★★★★★ Excellent\n2 ★★★★ Good\n3 ★★★ OK\n4 ★★ Poor\n5 ★ Bad\n6 Skip");
  assert.equal(r.type, "list"); assert.match(r.body.text, /^Thanks for visiting Chrompet, Asha! .+\nHow would you rate ST2\?$/);
  assert.deepEqual(r.action.sections[0].rows.map((x) => x.title), ["★★★★★ Excellent", "★★★★ Good", "★★★ OK", "★★ Poor", "★ Bad", "Skip"]);
});

test("no numbered choices, numbers out of order, or more than 10 → plain text (null)", () => {
  assert.equal(toInteractive("Welcome to Demo Salon! What's your name?"), null);
  assert.equal(toInteractive("Pick:\n1 A\n3 B"), null);
  assert.equal(toInteractive("Pick:\n" + Array.from({ length: 11 }, (_, k) => `${k + 1} Item`).join("\n")), null);
});

test("link button (payments): the last two lines, a short label and an https link, become one cta_url button", () => {
  const i = toLinkButton("Hi Asha, your bill for Haircut is ₹400.\nTap the button below to pay.\nPay ₹400\nhttps://rzp.io/rzp/abc123");
  assert.deepEqual(i, { type: "cta_url", body: { text: "Hi Asha, your bill for Haircut is ₹400.\nTap the button below to pay." },
    action: { name: "cta_url", parameters: { display_text: "Pay ₹400", url: "https://rzp.io/rzp/abc123" } } });
});

test("link button: no https link last, a label over 20 characters, or no text above → plain text (null)", () => {
  assert.equal(toLinkButton("Hi\nPay ₹400\nhttp://rzp.io/rzp/abc"), null, "http, not https");
  assert.equal(toLinkButton("Hi\nPay ₹400\nhttps://rzp.io/a b"), null, "a space in the link");
  assert.equal(toLinkButton("Hi\nPay the full bill now please\nhttps://rzp.io/rzp/abc"), null, "label too long for WhatsApp");
  assert.equal(toLinkButton("Pay ₹400\nhttps://rzp.io/rzp/abc"), null, "no message above the button");
  assert.equal(toLinkButton("Hi Asha! What would you like to do?\n1 Book\n2 My bookings"), null);
});
