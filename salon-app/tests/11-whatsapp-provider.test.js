// Which provider carries outgoing WhatsApp messages (decision KAP-1). No network: only the address and headers are checked.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.TEST_DATABASE_URL ||= "postgres://unused";
const { route } = await import("../src/services/whatsapp-sender.js");

const set = (vars) => { for (const [k, v] of Object.entries(vars)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } };

test("default (no WHATSAPP_PROVIDER) still sends through Meta with the Bearer token", () => {
  set({ WHATSAPP_PROVIDER: undefined, META_ACCESS_TOKEN: "meta-test-token", KAPSO_API_KEY: "kapso-test-key" });
  const r = route("111");
  assert.equal(r.url, "https://graph.facebook.com/v21.0/111/messages");
  assert.deepEqual(r.headers, { Authorization: "Bearer meta-test-token" });
});

test("kapso sends to Kapso's Meta-compatible address with X-API-Key, never the Meta token", () => {
  set({ WHATSAPP_PROVIDER: "kapso", META_ACCESS_TOKEN: "meta-test-token", KAPSO_API_KEY: "kapso-test-key" });
  const r = route("222");
  assert.equal(r.url, "https://api.kapso.ai/meta/whatsapp/v24.0/222/messages");
  assert.deepEqual(r.headers, { "X-API-Key": "kapso-test-key" });
});

test("kapso without a key fails without showing any secret", () => {
  set({ WHATSAPP_PROVIDER: "kapso", KAPSO_API_KEY: undefined, META_ACCESS_TOKEN: "meta-test-token" });
  assert.throws(() => route("222"), (e) => e.message === "send failed: KAPSO_API_KEY not set");
});

test("an unknown provider name is refused, not silently sent through Meta", () => {
  set({ WHATSAPP_PROVIDER: "twilio", META_ACCESS_TOKEN: "meta-test-token" });
  assert.throws(() => route("333"), /must be meta or kapso/);
  set({ WHATSAPP_PROVIDER: undefined });
});
