// Buttons (decision KAP-2): numbered choices at the end of a reply become WhatsApp buttons or a list whose ids are the
// same numbers, so a tap means exactly what typing the number meant. No network, no database.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.TEST_DATABASE_URL ||= "postgres://unused";
const { toInteractive } = await import("../src/services/whatsapp-sender.js");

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
  const g = toInteractive("Thanks, Priya! Which services should I show you?\n1 Men\n2 Women\n3 Show all");
  assert.equal(g.type, "button");
  assert.deepEqual(g.action.buttons.map((b) => [b.reply.id, b.reply.title]), [["1", "Men"], ["2", "Women"], ["3", "Show all"]]);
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
  const b = toInteractive("Sorry, I couldn't find a branch for that area. Please choose a branch:\n1 Central (T. Nagar, Mylapore, Nungambakkam)\n2 East (Velachery, Adyar, Thiruvanmiyur)");
  assert.deepEqual([b.action.sections[0].rows[0].title, b.action.sections[0].rows[0].description], ["Central", "T. Nagar, Mylapore, Nungambakkam"]);
});

test("booking confirmation keeps all its text in the body and offers 2 buttons", () => {
  const i = toInteractive("You're booked! ✅ Haircut, Mon 30 Nov, 09:00 at East with ST4.\n📍 14 East Street https://maps.example\nTo change or cancel, please call East on +91 90000 00001.\n1 Book another\n2 My bookings");
  assert.equal(i.type, "button");
  assert.match(i.body.text, /You're booked!/); assert.match(i.body.text, /please call East/);
  assert.deepEqual(i.action.buttons.map((b) => b.reply.title), ["Book another", "My bookings"]);
});

test("no numbered choices, numbers out of order, or more than 10 → plain text (null)", () => {
  assert.equal(toInteractive("Welcome to Demo Salon! What's your name?"), null);
  assert.equal(toInteractive("Pick:\n1 A\n3 B"), null);
  assert.equal(toInteractive("Pick:\n" + Array.from({ length: 11 }, (_, k) => `${k + 1} Item`).join("\n")), null);
});
