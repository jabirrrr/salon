// Notification bell (decision NTF-1). Seed: B01 = ST1 + C3 (Karthik), Central, 1 Dec (future, booked).
import { freshDb, pool, signIn, post, EMAIL } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

before(async () => { await freshDb(); });
after(async () => { await pool.end(); });

const bell = async (agent) => (await agent.get("/api/notifications")).body;

test("NTF-1: a change made by the owner shows on the Central receptionist's bell as unread; never on the owner's own bell", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  const desk = (await signIn(EMAIL.RC)).agent;
  const before = await bell(desk);
  assert.equal((await post(owner, "/api/appointments/B01/cancel", { reason: "salon_initiated" })).status, 200);
  const after = await bell(desk);
  const n = after.items.find((i) => i.appointmentId === "B01" && i.kind === "cancelled");
  assert.ok(n, "cancel of B01 is listed");
  assert.equal(n.unread, true);
  assert.equal(after.unread, before.unread + 1);
  assert.equal(JSON.stringify(after).includes("+91"), false);                 // names only, never phone numbers
  assert.equal((await bell(owner)).items.some((i) => i.appointmentId === "B01" && i.kind === "cancelled"), false);
});

test("NTF-1: marking as seen clears the count; it stays cleared until something new happens", async () => {
  const desk = (await signIn(EMAIL.RC)).agent;
  assert.equal((await post(desk, "/api/notifications/seen")).status, 200);
  const b = await bell(desk);
  assert.equal(b.unread, 0);
  assert.ok(b.items.every((i) => i.unread === false));
});

test("NTF-1: scope — the North branch manager does not see Central's changes; the stylist sees only their own bookings", async () => {
  const bmn = (await signIn(EMAIL.BMN)).agent;
  assert.equal((await bell(bmn)).items.some((i) => i.appointmentId === "B01"), false);
  const st1 = (await signIn(EMAIL.ST1)).agent;
  const mine = await bell(st1);
  assert.ok(mine.items.some((i) => i.appointmentId === "B01"), "ST1 sees the cancel of their own booking");
  assert.ok(mine.items.every((i) => i.stylist === "ST1"));
  const st2 = (await signIn(EMAIL.ST2)).agent;
  assert.equal((await bell(st2)).items.some((i) => i.appointmentId === "B01"), false);
});

test("NTF-1: signed out gets 401", async () => {
  const { request } = await import("./helpers.js");
  assert.equal((await request().get("/api/notifications")).status, 401);
});
