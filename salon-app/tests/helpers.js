// Test set-up: always the salon_test database and the demo clock (Sun 29 Nov 2026, 18:00 IST).
// This file must be imported FIRST in every test file (it sets the environment before config loads).
process.env.NODE_ENV = "test";
process.env.APP_CLOCK = "2026-11-29T18:00:00+05:30";
process.env.APP_ORIGIN = "http://localhost:5173";
// The "answer everyone" switch is OFF in tests unless a test turns it on itself: never taken from the developer's .env
// (dotenv doesn't replace a value that is already set, even an empty one). 2026-12-09: a laptop .env with it on broke 4 tests.
if (process.env.WHATSAPP_OPEN_TO_ALL === undefined) process.env.WHATSAPP_OPEN_TO_ALL = "";

export const ORIGIN = "http://localhost:5173";

const { migrate } = await import("../src/db/migrate.js");
const { seed, DEMO_PASSWORD } = await import("../src/db/seed.js");
const { pool } = await import("../src/db/pool.js");
const { createApp } = await import("../src/app.js");
const { setGeocoderForTests } = await import("../src/services/geo.js");
const supertest = (await import("supertest")).default;

export { pool, DEMO_PASSWORD };
export const app = createApp();

/**
 * WhatsApp (2026-12-05): the hand-made area lists were removed. A typed place that isn't a branch name goes to Google
 * geocoding; in tests to this fake (no network). Made-up points, each chosen so exactly ONE demo branch is within
 * its 5 km range (checked with geo.js byDistance against the seed points). Unknown text -> null (Google can't place it).
 */
export const FAKE_PLACES = {
  selaiyur: { lat: 12.945, lng: 80.08 },          // Tambaram 3.1 km (Vandalur 6, Chrompet 7.2: out of range)
  pammal: { lat: 12.995, lng: 80.175 },           // Pallavaram 4.2 km (Chrompet 5.7: out)
  anakaputur: { lat: 12.995, lng: 80.175 },       // a typo Google still places: Pallavaram
  "radha nagar": { lat: 12.92, lng: 80.16 },      // Chrompet 3.8 km (Pallavaram 5.4: out)
};
/** Every text the fake geocoder was asked, in order (tests may empty it). */
export const placesAsked = [];
/** Turn the fake geocoder on for this test file. */
export function useFakePlaces() {
  setGeocoderForTests((q) => { placesAsked.push(q); return FAKE_PLACES[String(q).trim().toLowerCase().replace(/\s+/g, " ")] ?? null; });
}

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
