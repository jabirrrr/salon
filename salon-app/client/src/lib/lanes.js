/**
 * Side-by-side lanes for one stylist's column in the Day view (developer 2026-12-13).
 *
 * With "Showing all states" on, a cancelled, moved or no-show booking can sit at the same time as the booking that
 * later took its place, and the two used to be drawn on top of each other. Booked and completed bookings never
 * overlap for one stylist (the database forbids it), so they always keep the left lane; the others take the first
 * lane where they don't touch anything. Blocks that touch (directly or through each other) share the column width
 * equally. "Touch" uses the drawn size, because short blocks are drawn at least 34px tall.
 *
 * blocks: [{ id, top, h, active }] (px)  ->  Map(id -> { lane, lanes })
 */
export function laneLayout(blocks) {
  const hits = (a, b) => a.top < b.top + b.h && b.top < a.top + a.h;
  const lanes = [];
  const laneOf = new Map();
  const place = (b, lane) => { (lanes[lane] ??= []).push(b); laneOf.set(b.id, lane); };
  for (const b of blocks.filter((x) => x.active)) place(b, 0);
  for (const b of blocks.filter((x) => !x.active).sort((x, y) => x.top - y.top)) {
    let lane = 0;
    while (lanes[lane]?.some((o) => hits(b, o))) lane++;
    place(b, lane);
  }
  const out = new Map();
  let group = [], end = -Infinity;
  const flush = () => {
    const n = Math.max(...group.map((g) => laneOf.get(g.id))) + 1;
    for (const g of group) out.set(g.id, { lane: laneOf.get(g.id), lanes: n });
  };
  for (const b of [...blocks].sort((x, y) => x.top - y.top)) {
    if (group.length && b.top >= end) { flush(); group = []; end = -Infinity; }
    group.push(b);
    end = Math.max(end, b.top + b.h);
  }
  if (group.length) flush();
  return out;
}
