// npm run seed:catalog — adds the SAMPLE service list and combo packages (src/db/sample-catalog.js, test data,
// developer 2026-12-07) to the demo salon. It does NOT reset anything and is safe to run again:
// - a service whose name is already there (any capitals) is REUSED: its name, price, time and switches stay as they
//   are; only an empty category or description is filled in;
// - a missing service is added (not on WhatsApp: the WhatsApp list shows at most 10 services; the owner can switch
//   any on in Services);
// - each combo is linked to its services (links already there are skipped).
// Same database guard as the base seed: the live demo (salon_demo) needs --confirm-demo; anything else is refused.
import { pathToFileURL } from "node:url";
import { pool, tx } from "./pool.js";
import { assertAllowedDatabase } from "./guard.js";
import { SAMPLE_SERVICES, SAMPLE_COMBOS, comboDescription } from "./sample-catalog.js";

export async function seedCatalog({ orgId = "demo", quiet = false } = {}) {
  const out = await tx(async (c) => {
    const db = await assertAllowedDatabase(c, { demoConfirmed: process.argv.includes("--confirm-demo") });
    if (!(await c.query("SELECT 1 FROM orgs WHERE id=$1", [orgId])).rows.length) throw new Error(`No salon "${orgId}" in ${db}.`);
    const r = { db, added: 0, reused: 0, filled: 0, links: 0 };
    const ids = new Map();   // lower-case name -> service id

    const upsert = async (x) => {
      const found = (await c.query("SELECT id FROM services WHERE org_id=$1 AND lower(name)=lower($2)", [orgId, x.name])).rows[0];
      if (found) {
        const f = await c.query(
          `UPDATE services SET category = COALESCE(category, $3), description = COALESCE(description, $4)
            WHERE id=$1 AND org_id=$2 AND (category IS NULL OR description IS NULL)`, [found.id, orgId, x.category, x.description]);
        r.reused += 1; r.filled += f.rowCount;
        ids.set(x.name.toLowerCase(), found.id);
        return;
      }
      const { rows: [{ id }] } = await c.query(
        `INSERT INTO services (org_id, name, duration_minutes, buffer_minutes, price, bookable_on_whatsapp, active, audience, category, description)
         VALUES ($1,$2,$3,0,$4,false,true,$5,$6,$7) RETURNING id`,
        [orgId, x.name, x.minutes, x.price, x.audience, x.category, x.description]);
      r.added += 1;
      ids.set(x.name.toLowerCase(), id);
    };

    for (const x of SAMPLE_SERVICES) await upsert(x);
    for (const cb of SAMPLE_COMBOS) {
      await upsert({ ...cb, description: comboDescription(cb) });
      const comboId = ids.get(cb.name.toLowerCase());
      let position = 0;
      for (const [g, item] of cb.items.entries()) {
        for (const name of Array.isArray(item) ? item : [item]) {
          const itemId = ids.get(name.toLowerCase());
          if (!itemId) throw new Error(`Combo "${cb.name}" names an unknown service "${name}".`);
          const l = await c.query(
            `INSERT INTO service_combo_items (org_id, combo_id, item_id, choice_group, position) VALUES ($1,$2,$3,$4,$5)
             ON CONFLICT (org_id, combo_id, item_id) DO NOTHING`, [orgId, comboId, itemId, g + 1, ++position]);
          r.links += l.rowCount;
        }
      }
    }
    return r;
  });
  if (!quiet) console.log(`Sample services on ${out.db} (salon "${orgId}"): ${out.added} added, ${out.reused} already there `
    + `(${out.filled} got a category or description), ${out.links} combo links added. Nothing was deleted.`);
  return out;
}

// run directly: npm run seed:catalog
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  seedCatalog().then(() => pool.end()).catch(async (e) => { console.error("FAILED:", e.message); await pool.end().catch(() => {}); process.exit(1); });
}
