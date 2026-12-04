// Test set-up: always the salon_test database and the demo clock (Sun 29 Nov 2026, 18:00 IST).
// This file must be imported FIRST in every test file (it sets the environment before config loads).
process.env.NODE_ENV = "test";
process.env.APP_CLOCK = "2026-11-29T18:00:00+05:30";
process.env.APP_ORIGIN = "http://localhost:5173";

export const ORIGIN = "http://localhost:5173";

const { migrate } = await import("../src/db/migrate.js");
const { seed, DEMO_PASSWORD } = await import("../src/db/seed.js");
const { pool } = await import("../src/db/pool.js");
const { createApp } = await import("../src/app.js");
const supertest = (await import("supertest")).default;

export { pool, DEMO_PASSWORD };
export const app = createApp();

/** Empty salon_test and load the seed again. */
export async function freshDb() {
  await migrate({ reset: true, quiet: true });
  await seed({ quiet: true, rounds: 4 });
}

/** A browser-like client with cookies, signed in as the given demo email. */
export async function signIn(email, password = DEMO_PASSWORD) {
  const agent = supertest.agent(app);
  const res = await agent.post("/api/auth/login").set("Origin", ORIGIN).send({ email, password });
  return { agent, res };
}
export const post = (agent, url, body = {}) => agent.post(url).set("Origin", ORIGIN).send(body);
export const put = (agent, url, body = {}) => agent.put(url).set("Origin", ORIGIN).send(body);
export const request = () => supertest(app);

export const EMAIL = {
  O1: "owner@demo-salon.example", BMN: "bm.north@demo-salon.example", BMC: "bm.central@demo-salon.example",
  BME: "bm.east@demo-salon.example", RC: "desk.central@demo-salon.example", RE: "desk.empty@demo-salon.example",
  GM: "gm@demo-salon.example", ST1: "st1@demo-salon.example", ST2: "st2@demo-salon.example", XO: "owner@other-salon.example",
};
