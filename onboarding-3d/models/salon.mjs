// The salon, as code. This file computes the geometry (arches, curves, placements) and writes a Sculta-Pipe script;
// Sculta then builds the watertight solids and exports public/models/salon.glb (tools/build-models.sh runs both).
//
// World coordinates used everywhere below (and in the page): metres, X right, Y up, Z into the salon (the door
// threshold is Z = 0, the back wall Z = 16). Sculta models Z-up and its glTF export maps (x, y, z) → (x, z, -y),
// so a world point (X, Y, Z) is written as Sculta (X, -Z, Y). Verified with models/.build/axis.glb.
//
// Every light fitting gets its own material name (light_desk, light_halo_1…4, light_niche_1…3, light_pendant,
// light_cove, sky) so the page can switch zones on and off by name. Off = a pale frosted fitting; on = emissive.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = new URL("./.build/salon.sculta", import.meta.url);
const f = (n) => (Math.abs(n) < 1e-9 ? "0" : Number(n.toFixed(4)).toString());
const pts = (arr) => `[${arr.map(([a, b]) => `(${f(a)}, ${f(b)})`).join(", ")}]`;
const p3 = (arr) => `[${arr.map(([a, b, c]) => `(${f(a)}, ${f(b)}, ${f(c)})`).join(", ")}]`;
const S = (X, Y, Z) => `(${f(X)}, ${f(-Z)}, ${f(Y)})`;          // world → Sculta position string
const deg = (d) => (d * Math.PI) / 180;

// ---------- materials (sRGB colours, as Sculta expects) ----------
const MAT = {
  plaster: 'mat("plaster", color=(0.953, 0.925, 0.882), roughness=0.95)',
  travertine: 'mat("travertine", color=(0.851, 0.788, 0.690), roughness=0.8)',
  floor: 'mat("floor", color=(0.835, 0.776, 0.686), roughness=0.75)',
  paving: 'mat("paving", color=(0.800, 0.765, 0.706), roughness=0.9)',
  champagne: 'mat("champagne", color=(0.784, 0.663, 0.416), metallic=0.9, roughness=0.3)',
  oak: 'mat("oak", color=(0.796, 0.710, 0.569), roughness=0.7)',
  walnut: 'mat("walnut", color=(0.420, 0.310, 0.227), roughness=0.6)',
  leather: 'mat("leather", color=(0.914, 0.875, 0.812), roughness=0.6)',
  boucle: 'mat("boucle", color=(0.937, 0.910, 0.863), roughness=0.95)',
  mirror: 'mat("mirror", color=(0.86, 0.87, 0.88), metallic=1.0, roughness=0.04)',
  glass: 'mat("glass", color=(0.90, 0.93, 0.92, 0.22), roughness=0.05)',
  amber: 'mat("amber", color=(0.70, 0.43, 0.18, 0.8), roughness=0.15)',
  frosted: 'mat("frosted", color=(0.95, 0.94, 0.91, 0.7), roughness=0.4)',
  ceramic: 'mat("ceramic", color=(0.97, 0.96, 0.94), roughness=0.35)',
  stem: 'mat("stem", color=(0.55, 0.47, 0.36), roughness=0.8)',
  bloom: 'mat("bloom", color=(0.98, 0.97, 0.95), roughness=0.7)',
  // realism pass, Checkpoint 2: the salon's working things
  dryer: 'mat("dryer", color=(0.09, 0.085, 0.08), roughness=0.42)',
  bristle: 'mat("bristle", color=(0.16, 0.13, 0.11), roughness=0.95)',
  towel: 'mat("towel", color=(0.97, 0.96, 0.94), roughness=0.95)',
  soil: 'mat("soil", color=(0.22, 0.17, 0.13), roughness=1.0)',
  // the reference pass (2026-12-15): the ceiling coloured apart from the walls, and the counter's cream drawer units
  ceiling: 'mat("ceiling", color=(0.98, 0.973, 0.953), roughness=0.95)',
  lacquer: 'mat("lacquer", color=(0.92, 0.89, 0.84), roughness=0.55)',
};
// A light fitting: pale when off; the page drives emissiveIntensity (exported at 1, set to 0 on load).
const light = (name) => `mat("${name}", color=(0.98, 0.95, 0.90), roughness=0.5, emissive=(1.0, 0.86, 0.64), emissive_strength=1.0)`;
const SKY = 'mat("sky", color=(1.0, 0.98, 0.95), roughness=1.0, emissive=(1.0, 0.97, 0.91), emissive_strength=1.0)';

// ---------- 2D shapes ----------
/** A round-topped arch: straight sides up to hs, then a half-ellipse of the given rise. CCW, closed. */
function arch(w, hs, rise = w / 2, n = 24) {
  const out = [[-w / 2, 0], [w / 2, 0]];
  for (let i = 0; i <= n; i += 1) {
    const a = (Math.PI * i) / n;
    out.push([(w / 2) * Math.cos(a), hs + rise * Math.sin(a)]);
  }
  return out;
}
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** A wall with a round-topped opening cut up from the floor: the opening is a notch in the outline (a hole may not
 *  touch the edge). Walks: bottom-left → up the left jamb → over the arch → down the right jamb → out to the right. */
function notchWall(x0, x1, top, w, hs, rise, n = 28) {
  const over = [];
  for (let i = 0; i <= n; i += 1) {
    const a = Math.PI - (Math.PI * i) / n;               // left side of the arch (π) to the right side (0)
    over.push([(w / 2) * Math.cos(a), hs + rise * Math.sin(a)]);
  }
  return [[x0, 0], [-w / 2, 0], ...over, [w / 2, 0], [x1, 0], [x1, top], [x0, top]];
}
const shift = (poly, dx, dy) => poly.map(([x, y]) => [x + dx, y + dy]);
/** An arc of a circle in the floor plan (world X/Z), as Sculta XY points. */
const arcXZ = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => {
  const a = deg(a0 + ((a1 - a0) * i) / n);
  return [cx + r * Math.cos(a), -(cz - r * Math.sin(a))];   // world Z grows into the salon; the bulge faces the door
});

// A flat shape standing up, facing along the depth axis (its thickness runs into the salon from world Z = z).
const standZ = (poly, holes, t, x, z) => `extrude2d(${pts(poly)}, 0, ${f(t)}${holes.length ? `, holes=[${holes.map(pts).join(", ")}]` : ""}) | rot(90, 0, 0) | move(${f(x)}, ${f(-z)}, 0)`;
// A flat shape standing up, facing along X (its thickness runs toward +X from world X = x); u runs along world Z.
const standX = (poly, holes, t, x, z) => `extrude2d(${pts(poly.map(([u, h]) => [-u, h]))}, 0, ${f(t)}${holes.length ? `, holes=[${holes.map((hp) => pts(hp.map(([u, h]) => [-u, h]))).join(", ")}]` : ""}) | rot(90, 0, 0) | rot(0, 0, 90) | move(${f(x)}, ${f(-z)}, 0)`;

const L = [];
const part = (name, expr, material, group) => L.push(`${name} = ${expr}\n  | ${material}${group ? `\n  | group("${group}")` : ""}`);
const note = (s) => L.push(`\n# ---------- ${s} ----------`);

// ====================================================================================================
note("shell: floor, forecourt, ceiling, side walls");
part("floor", `box(9.0, 16.0, 0.1, at=${S(0, -0.05, 8)})`, MAT.floor, "shell");
part("forecourt", `box(14.0, 5.0, 0.1, at=${S(0, -0.06, -2.5)})`, MAT.paving, "shell");
part("ceiling", `box(9.0, 16.3, 0.1, at=${S(0, 4.25, 8.15)})`, MAT.ceiling, "shell");
part("wall_left", `box(0.2, 16.3, 4.3, at=${S(-4.6, 2.15, 8.15)})`, MAT.plaster, "shell");
part("wall_right", `box(0.2, 16.3, 4.3, at=${S(4.6, 2.15, 8.15)})`, MAT.plaster, "shell");

note("façade with the arched doorway (world Z -0.3..0)");
part("facade", standZ(notchWall(-5.5, 5.5, 4.6, 2.6, 2.6, 1.3), [], 0.3, 0, -0.3), MAT.plaster, "shell");
part("facade_plinth", `box(11.0, 0.06, 0.32, at=${S(0, 0.16, -0.33)}) | bevel(all, 0.006, segs=2)`, MAT.travertine, "shell");
// the transom: the fixed arched glass above the doors, and its champagne frame (arc from right jamb to left jamb)
const transomArc = arch(2.6, 0, 1.3).slice(2).map(([x, y]) => [x, y + 2.6]);       // (1.3, 2.6) … (-1.3, 2.6)
part("transom_glass", standZ([[-1.3, 2.6], ...transomArc.slice(0, -1)], [], 0.02, 0, -0.16), MAT.glass, "doors");
part("transom_frame", `tube(${p3(transomArc.map(([x, y]) => [x, 0.16, y]))}, r=0.025)`, MAT.champagne, "doors");
part("transom_bar", `box(2.6, 0.05, 0.05, at=${S(0, 2.6, -0.16)})`, MAT.champagne, "doors");

note("the two glass door leaves, built closed at Z = 0 so the page can swing them open around their hinges");
// a leaf built at its hinge (x = 0), 1.292 wide toward +x (1.6 cm meeting reveal in the middle), moved to the jamb
const leaf = (name, hingeX, mirror) => {
  const sx = mirror ? -1 : 1;
  const glass = `box(1.2, 0.02, 2.5, at=(${f(sx * 0.646)}, 0, 1.3)) | move(${f(hingeX)}, 0, 0)`;
  const frame = `[box(0.05, 0.05, 2.6, at=(${f(sx * 0.025)}, 0, 1.3)), box(0.05, 0.05, 2.6, at=(${f(sx * 1.267)}, 0, 1.3)), box(1.292, 0.05, 0.06, at=(${f(sx * 0.646)}, 0, 0.03)), box(1.292, 0.05, 0.06, at=(${f(sx * 0.646)}, 0, 2.57)), box(0.03, 0.08, 0.5, at=(${f(sx * 1.12)}, 0, 1.1))] | move(${f(hingeX)}, 0, 0)`;
  part(`${name}_glass`, glass, MAT.glass, "doors");
  part(`${name}_frame`, frame, MAT.champagne, "doors");
};
leaf("door_l", -1.3, false);
leaf("door_r", 1.3, true);

note("the plaster arch between the vestibule and the salon (world Z 2.3..2.7)");
part("arch_wall", standZ(notchWall(-4.5, 4.5, 4.2, 4.8, 2.6, 1.0, 32), [], 0.4, 0, 2.3), MAT.plaster, "shell");

note("the back wall and its tall arched window (world Z 16)");
const win = arch(2.4, 2.0, 1.2, 28).map(([x, y]) => [x, y + 0.5]);          // sill 0.5 m, springs at 2.5 m, top 3.7 m
part("wall_back", standZ(rect(-4.5, 0, 4.5, 4.2), [win], 0.2, 0, 16.0), MAT.plaster, "shell");
part("window_sky", standZ(win, [], 0.02, 0, 16.16), SKY, "window");
// frame loop: bottom right → up the right side → over the arch → down the left side → back along the sill
const winArc = arch(2.4, 2.0, 1.2, 28).slice(2).map(([x, y]) => [x, -16.02, y + 0.5]);   // Sculta coords
part("window_frame", `tube(${p3([[1.2, -16.02, 0.5], ...winArc, [-1.2, -16.02, 0.5], [1.2, -16.02, 0.5]])}, r=0.03)`, MAT.champagne, "window");
part("window_mullions", `[box(0.04, 0.04, 3.2, at=${S(0, 2.1, 16.02)}), box(2.4, 0.04, 0.04, at=${S(0, 2.5, 16.02)})]`, MAT.champagne, "window");

note("cove light lines along the top of both walls (zone: open)");
part("coves", `[box(0.06, 13.4, 0.05, at=${S(-4.45, 4.02, 9.3)}), box(0.06, 13.4, 0.05, at=${S(4.45, 4.02, 9.3)})]`, light("light_cove"), "lights_open");

note("fluted oak panel behind the reception (left wall, world Z 3.4..6.8)");
part("oak_panel", `box(0.06, 3.4, 2.7, at=${S(-4.47, 1.35, 5.1)})`, MAT.oak, "reception");
part("oak_flutes", `[${Array.from({ length: 48 }, (_, i) => `cyl(0.022, 2.6, segs=10, at=${S(-4.44, 1.35, 3.47 + i * 0.07)})`).join(", ")}]`, MAT.oak, "reception");

note("reception desk: curved travertine, reeded front, champagne edge (centre world X -1.8, Z 5.4)");
// the desk is an arc around a centre behind it; its bulge faces the door
const DC = { x: -1.8, z: 6.5 };
const outer = arcXZ(DC.x, DC.z, 1.5, 25, 155, 40);
const inner = arcXZ(DC.x, DC.z, 1.05, 155, 25, 40);
part("desk_body", `extrude2d(${pts([...outer, ...inner])}, 0, 1.04)`, MAT.travertine, "reception");
const topOuter = arcXZ(DC.x, DC.z, 1.58, 22, 158, 44);
const topInner = arcXZ(DC.x, DC.z, 1.0, 158, 22, 44);
part("desk_top", `extrude2d(${pts([...topOuter, ...topInner])}, 1.04, 1.09) | bevel(sharp, 0.008, segs=2)`, MAT.travertine, "reception");
const reeds = Array.from({ length: 34 }, (_, i) => {
  const a = deg(28 + (124 * i) / 33);
  return `cyl(0.028, 0.96, segs=10, at=(${f(DC.x + 1.51 * Math.cos(a))}, ${f(-(DC.z - 1.51 * Math.sin(a)))}, 0.5))`;
});
part("desk_reeds", `[${reeds.join(", ")}]`, MAT.travertine, "reception");
part("desk_edge", `tube(${p3(arcXZ(DC.x, DC.z, 1.585, 22, 158, 44).map(([x, y]) => [x, y, 1.09]))}, r=0.012)`, MAT.champagne, "reception");
part("desk_glow", `tube(${p3(arcXZ(DC.x, DC.z, 1.54, 26, 154, 40).map(([x, y]) => [x, y, 0.04]))}, r=0.014)`, light("light_desk"), "lights_desk");

note("on the desk: a brass bell, a closed leather book, white orchids");
const deskTop = (a, r) => ({ x: DC.x + r * Math.cos(deg(a)), z: DC.z - r * Math.sin(deg(a)) });
const bell = deskTop(60, 1.3);
part("desk_bell", `revolve([(0, 0), (0.05, 0), (0.05, 0.01), (0.045, 0.03), (0.03, 0.06), (0.008, 0.075), (0.008, 0.09), (0, 0.09)], segs=32) | move(${f(bell.x)}, ${f(-bell.z)}, 1.09)`, MAT.champagne, "reception");
const book = deskTop(105, 1.28);
part("desk_book", `box(0.26, 0.2, 0.035) | rot(0, 0, 12) | move(${f(book.x)}, ${f(-book.z)}, 1.1075)`, MAT.walnut, "reception");
const orch = deskTop(135, 1.25);
part("desk_vase", `revolve([(0, 0), (0.06, 0), (0.075, 0.06), (0.06, 0.16), (0.04, 0.2), (0.04, 0.22), (0, 0.22)], segs=32) | move(${f(orch.x)}, ${f(-orch.z)}, 1.09)`, MAT.ceramic, "reception");
part("desk_stems", `[tube(${p3([[orch.x, -orch.z, 1.28], [orch.x + 0.02, -orch.z, 1.5], [orch.x + 0.09, -orch.z + 0.02, 1.68]])}, r=0.006), tube(${p3([[orch.x, -orch.z, 1.28], [orch.x - 0.03, -orch.z - 0.01, 1.47], [orch.x - 0.1, -orch.z - 0.04, 1.6]])}, r=0.006)]`, MAT.stem, "reception");
part("desk_blooms", `[${[[0.09, 0.02, 1.68], [0.06, 0.01, 1.62], [-0.1, -0.04, 1.6], [-0.07, -0.03, 1.55], [0.03, 0.0, 1.56]].map(([dx, dz, y]) => `sphere(0.028, segs=12, at=(${f(orch.x + dx)}, ${f(-orch.z + dz)}, ${f(y)}))`).join(", ")}]`, MAT.bloom, "reception");

note("the ring pendant over the desk, and the wall-washer (zone: desk)");
const RP = { x: -1.8, y: 2.85, z: 5.55 };
part("pendant_ring", `torus(0.44, 0.022, segs=64, rings=10) | move(${f(RP.x)}, ${f(-RP.z)}, ${f(RP.y)})`, MAT.champagne, "reception");
part("pendant_light", `torus(0.41, 0.014, segs=64, rings=8) | move(${f(RP.x)}, ${f(-RP.z)}, ${f(RP.y - 0.03)})`, light("light_desk"), "lights_desk");
part("pendant_cords", `[${[0, 120, 240].map((a) => `cyl(0.004, 1.35, segs=6, at=(${f(RP.x + 0.44 * Math.cos(deg(a)))}, ${f(-RP.z + 0.44 * Math.sin(deg(a)))}, ${f(RP.y + 0.675)}))`).join(", ")}]`, MAT.champagne, "reception");
part("washer", `box(0.05, 3.2, 0.035, at=${S(-4.42, 2.76, 5.1)})`, light("light_desk"), "lights_desk");

const raw = (s) => L.push(s);
const at3 = (list) => `[${list.map(([X, Y, Z]) => S(X, Y, Z)).join(", ")}]`;

// ====================================================================================================
note("styling stations, after the reference photo: six tall arched mirrors with LED halos, one long floating stone counter, globe sconces (right wall, world X 4.5, Z 6.9 … 12.9); each halo is its own light");
const STATIONS = [6.9, 8.1, 9.3, 10.5, 11.7, 12.9];
const BETWEEN = STATIONS.slice(1).map((Z) => Z - 0.6);              // the sconces and drawer units, between the stations
const mirrorArch = shift(arch(0.66, 1.42, 0.33), 0, 1.0);          // 1.00 → 2.75 m
const frameArch = shift(arch(0.74, 1.46, 0.37), 0, 0.96);          // 0.96 → 2.79 m
const haloArch = shift(arch(0.86, 1.52, 0.43), 0, 0.92);           // 0.92 → 2.87 m
STATIONS.forEach((Z, i) => {
  const n = i + 1;
  part(`mirror_${n}`, standX(mirrorArch, [], 0.02, 4.40, Z), MAT.mirror, "stations");
  part(`mirror_frame_${n}`, standX(frameArch, [mirrorArch], 0.05, 4.37, Z), MAT.champagne, "stations");
  part(`halo_${n}`, standX(haloArch, [frameArch], 0.02, 4.43, Z), light(`light_halo_${n}`), "lights_stations");
});
// one floating stone counter the length of the row (open underneath for the clients' feet), cream drawer units between
part("counter", `box(0.42, 7.3, 0.05, at=${S(4.29, 0.875, 9.9)}) | bevel(all, 0.008, segs=2)`, MAT.travertine, "stations");
part("counter_glow", `box(0.012, 7.2, 0.01, at=${S(4.095, 0.846, 9.9)})`, light("light_counter"), "lights_stations");
part("counter_drawers", `[${BETWEEN.map((Z) => `box(0.38, 0.34, 0.84, at=${S(4.29, 0.42, Z)}) | bevel(all, 0.008, segs=2)`).join(", ")}]`, MAT.lacquer, "stations");
part("counter_pulls", `[${BETWEEN.flatMap((Z) => [0.66, 0.36].map((y) => `box(0.012, 0.16, 0.012, at=${S(4.095, y, Z)})`)).join(", ")}]`, MAT.champagne, "stations");
part("counter_brushes", `[${STATIONS.map((Z) => `cyl(0.018, 0.22, segs=12, axis=y, at=${S(4.24, 0.918, Z - 0.28)})`).join(", ")}]`, MAT.walnut, "stations");
// brass globe sconces between the mirrors: a wall plate, a short arm, a cup and a frosted globe (zone: stations)
part("sconce_brass", `[${BETWEEN.map((Z) => `cyl(0.045, 0.02, segs=24, axis=x, at=${S(4.49, 1.95, Z)})`).join(", ")}, ${BETWEEN.map((Z) => `tube(${p3([[4.48, -Z, 1.95], [4.36, -Z, 1.95], [4.3, -Z, 2.0]])}, r=0.009)`).join(", ")}, ${BETWEEN.map((Z) => `revolve([(0, 0), (0.03, 0), (0.045, 0.03), (0.04, 0.035), (0, 0.035)], segs=24) | move(4.3, ${f(-Z)}, 1.995)`).join(", ")}]`, MAT.champagne, "stations");
part("sconce_globes", `[${BETWEEN.map((Z) => `sphere(0.075, segs=28, at=${S(4.3, 2.1, Z)})`).join(", ")}]`, light("light_sconce"), "lights_stations");
// the barber-style chair after the photo: a rounded high back, arms, a brass pedestal with a round base plate and a
// footrest; built once at the origin (facing +X, toward the mirror) and placed six times
raw(`_chair_base = union([revolve([(0, 0), (0.3, 0), (0.3, 0.018), (0.27, 0.03), (0.06, 0.035), (0.045, 0.06), (0.045, 0.4), (0.075, 0.42), (0.075, 0.48), (0, 0.48)], segs=48), tube([(0.04, 0, 0.33), (0.21, 0, 0.21)], r=0.012), tube([(0.17, -0.16, 0.21), (0.3, -0.13, 0.19), (0.33, 0, 0.19), (0.3, 0.13, 0.19), (0.17, 0.16, 0.21)], r=0.012)])\n  | ${MAT.champagne}`);
raw(`_chair_body = union([box(0.56, 0.56, 0.15, at=(0.03, 0, 0.555)), box(0.14, 0.58, 0.8) | rot(0, -9, 0) | move(-0.25, 0, 0.98), box(0.46, 0.09, 0.08, at=(0.0, 0.31, 0.79)), box(0.46, 0.09, 0.08, at=(0.0, -0.31, 0.79)), box(0.1, 0.08, 0.22, at=(0.12, 0.3, 0.67)), box(0.1, 0.08, 0.22, at=(0.12, -0.3, 0.67))])\n  | subsurf(levels=2)\n  | ${MAT.leather}`);
raw(`chairs_base = inst(_chair_base, at=${at3(STATIONS.map((Z) => [3.45, 0, Z]))}, group="stations")`);
raw(`chairs_body = inst(_chair_body, at=${at3(STATIONS.map((Z) => [3.45, 0, Z]))}, group="stations")`);
// the trolley now stands at the end of the row
part("trolley", `union([box(0.42, 0.34, 0.66, at=${S(3.95, 0.4, 13.75)}) | bevel(all, 0.008, segs=2), box(0.44, 0.36, 0.03, at=${S(3.95, 0.745, 13.75)}) | bevel(all, 0.006, segs=2)])`, MAT.walnut, "stations");
part("trolley_rail", `tube(${p3([[3.72, -13.6, 0.75], [3.72, -13.6, 0.86], [3.72, -13.9, 0.86], [3.72, -13.9, 0.75]])}, r=0.01)`, MAT.champagne, "stations");

note("the track light rail along the stations aisle, after the photo (zone: stations): champagne, a warm spot head over each chair");
part("track_rail", `box(0.04, 10.6, 0.04, at=${S(2.25, 4.178, 9.4)})`, MAT.champagne, "stations");
const head = (Z, extra) => `${extra} | rot(0, -18, 0) | move(2.28, ${f(-Z)}, 4.085)`;
part("track_heads", `[${STATIONS.map((Z) => head(Z, "cyl(0.034, 0.12, segs=18)")).join(", ")}, ${STATIONS.map((Z) => `cyl(0.008, 0.06, segs=8, at=${S(2.25, 4.15, Z)})`).join(", ")}]`, MAT.champagne, "stations");
part("track_lenses", `[${STATIONS.map((Z) => head(Z, "cyl(0.027, 0.008, segs=18, at=(0, 0, -0.062))")).join(", ")}]`, light("light_track"), "lights_stations");

note("a lit arched shelf alcove above the basins, left of the window, after the photo (zone: products)");
const AL = { x: -2.3, w: 1.9, y0: 1.05, y1: 3.3 };
const alOpen = shift(arch(1.5, 1.2, 0.75), AL.x, AL.y0 + 0.12);                       // 1.17 → 3.12 m
part("alcove", `${standZ(rect(AL.x - AL.w / 2, AL.y0, AL.x + AL.w / 2, AL.y1), [], 0.3, 0, 15.7)} | cut(${standZ(alOpen, [], 0.25, 0, 15.68)})`, MAT.plaster, "alcove");
part("alcove_glow", standZ(shift(arch(1.44, 1.2, 0.72), AL.x, AL.y0 + 0.15), [], 0.01, 0, 15.92), light("light_alcove"), "lights_products");
part("alcove_shelves", `[${[1.72, 2.3].map((y) => `box(1.46, 0.22, 0.03, at=${S(AL.x, y, 15.81)}) | bevel(all, 0.005, segs=1)`).join(", ")}]`, MAT.travertine, "alcove");
part("alcove_vases", `[revolve([(0, 0), (0.05, 0), (0.07, 0.07), (0.05, 0.17), (0.03, 0.2), (0.032, 0.22), (0, 0.22)], segs=32) | move(${f(AL.x - 0.45)}, -15.8, 1.735), revolve([(0, 0), (0.07, 0), (0.08, 0.04), (0.07, 0.1), (0, 0.1)], segs=32) | move(${f(AL.x + 0.1)}, -15.8, 1.735), revolve([(0, 0), (0.04, 0), (0.06, 0.1), (0.035, 0.26), (0.04, 0.29), (0, 0.29)], segs=32) | move(${f(AL.x + 0.42)}, -15.8, 2.315)]`, MAT.ceramic, "alcove");

note("the product wall: travertine with 12 arched niches (left wall, world Z 9.5..13.5); one light per shelf row");
const NICHE_Z = [10.0, 11.0, 12.0, 13.0];
const NICHE_BASE = [0.45, 1.35, 2.25];
const nicheArch = arch(0.7, 0.45, 0.35);
const cutters = NICHE_BASE.flatMap((b) => NICHE_Z.map((Z) => standX(shift(nicheArch, 0, b), [], 0.37, -4.35, Z)));
part("product_wall", `box(0.45, 4.0, 3.2, at=${S(-4.275, 1.6, 11.5)}) | bevel(all, 0.01, segs=2) | cut([${cutters.join(", ")}])`, MAT.travertine, "products");
NICHE_BASE.forEach((b, r) => {
  const plates = NICHE_Z.map((Z) => standX(shift(arch(0.6, 0.42, 0.29), 0, b + 0.03), [], 0.01, -4.349, Z));
  part(`niche_lights_${r + 1}`, `[${plates.join(", ")}]`, light(`light_niche_${r + 1}`), "lights_products");
});
raw(`_bottle = revolve([(0, 0), (0.034, 0), (0.036, 0.004), (0.036, 0.15), (0.016, 0.185), (0.013, 0.22), (0, 0.22)], segs=24)\n  | ${MAT.amber}`);
raw(`_jar = revolve([(0, 0), (0.045, 0), (0.046, 0.006), (0.046, 0.075), (0.036, 0.088), (0, 0.088)], segs=24)\n  | ${MAT.frosted}`);
raw(`_towel = box(0.24, 0.18, 0.05) | subsurf(levels=1)\n  | ${MAT.bloom}`);
raw(`bottles = inst(_bottle, at=${at3(NICHE_BASE.flatMap((b) => NICHE_Z.flatMap((Z) => [[-4.2, b, Z - 0.18], [-4.24, b, Z + 0.02]])))}, group="products")`);
raw(`jars = inst(_jar, at=${at3(NICHE_BASE.flatMap((b, r) => NICHE_Z.map((Z) => [-4.18, b, Z + 0.2 - (r === 1 ? 0.05 : 0)])))}, group="products")`);
raw(`towels = inst(_towel, at=${at3([[-4.2, 0.45, 9.0 + 4.4], [-4.2, 0.5, 9.0 + 4.4]].slice(0, 0))}, group="products")`.replace("inst(_towel, at=[]", "inst(_towel, at=[(-4.2, -13.4, 0.48)]"));

note("backwash: two reclining chairs with basins on oak cabinets (world X -3.0 / -1.6, Z 14.6), pendants above");
const BW = [-3.0, -1.6];
raw(`_bw_chair = union([box(0.6, 0.62, 0.14, at=(0, 0, 0.52)), box(0.6, 0.12, 0.62, at=(0, -0.34, 0.82)) , box(0.52, 0.5, 0.1, at=(0, 0.5, 0.36))])\n  | subsurf(levels=2)\n  | ${MAT.leather}`);
raw(`_bw_base = box(0.36, 0.5, 0.46, at=(0, 0, 0.23))\n  | ${MAT.champagne}`);
raw(`backwash_chairs = inst(_bw_chair, at=${at3(BW.map((X) => [X, 0, 14.5]))}, group="backwash")`);
raw(`backwash_bases = inst(_bw_base, at=${at3(BW.map((X) => [X, 0, 14.5]))}, group="backwash")`);
part("backwash_cabinets", `[${BW.map((X) => `box(0.62, 0.46, 0.84, at=${S(X, 0.42, 15.6)}) | bevel(all, 0.008, segs=2)`).join(", ")}]`, MAT.oak, "backwash");
part("backwash_basins", `[${BW.map((X) => `revolve([(0, 0), (0.27, 0), (0.29, 0.11), (0.26, 0.15), (0.23, 0.15), (0.2, 0.05), (0, 0.05)], segs=40) | move(${f(X)}, ${f(-15.45)}, 0.84)`).join(", ")}]`, MAT.ceramic, "backwash");
part("backwash_pendants", `[${BW.map((X) => `revolve([(0, 0), (0.17, 0), (0.17, 0.02), (0.12, 0.13), (0.02, 0.17), (0, 0.17)], segs=40) | move(${f(X)}, ${f(-15.2)}, 2.3)`).join(", ")}]`, MAT.champagne, "backwash");
part("backwash_pendant_lights", `[${BW.map((X) => `cyl(0.15, 0.012, segs=40, at=${S(X, 2.295, 15.2)})`).join(", ")}]`, light("light_pendant"), "lights_products");
part("backwash_cords", `[${BW.map((X) => `cyl(0.004, 1.75, segs=6, at=${S(X, 3.345, 15.2)})`).join(", ")}]`, MAT.champagne, "backwash");

note("treatment bed (world X 2.7, Z 14.9) and the manicure table with its brass lamp (world X 1.0, Z 13.9)");
part("bed_base", `box(1.9, 0.64, 0.44, at=${S(2.7, 0.22, 14.9)}) | bevel(all, 0.01, segs=2)`, MAT.oak, "treatment");
part("bed_cushion", `box(1.96, 0.7, 0.16, at=${S(2.7, 0.52, 14.9)}) | subsurf(levels=2)`, MAT.leather, "treatment");
part("bed_pillow", `box(0.34, 0.5, 0.1, at=${S(3.45, 0.65, 14.9)}) | subsurf(levels=2)`, MAT.bloom, "treatment");
part("mani_table", `revolve([(0, 0), (0.22, 0), (0.22, 0.02), (0.05, 0.04), (0.05, 0.7), (0.38, 0.7), (0.38, 0.74), (0, 0.74)], segs=48) | move(1.0, ${f(-13.9)}, 0)`, MAT.travertine, "treatment");
part("mani_stools", `[${[[0.45, 13.9], [1.55, 13.9]].map(([X, Z]) => `revolve([(0, 0), (0.2, 0), (0.22, 0.1), (0.2, 0.44), (0, 0.46)], segs=40) | move(${f(X)}, ${f(-Z)}, 0)`).join(", ")}]`, MAT.boucle, "treatment");
part("mani_lamp", `[tube(${p3([[1.22, -14.05, 0.74], [1.22, -14.05, 1.12], [1.1, -13.95, 1.2]])}, r=0.008), revolve([(0, 0), (0.07, 0), (0.07, 0.008), (0.04, 0.06), (0, 0.065)], segs=24) | move(1.1, ${f(-13.95)}, 1.13)]`, MAT.champagne, "treatment");
part("mani_lamp_light", `cyl(0.06, 0.006, segs=24, at=${S(1.1, 1.128, 13.95)})`, light("light_pendant"), "lights_products");

note("the bouclé lounge by the entrance (world X 2.7, Z 4.6) and the plinth with a vase in the vestibule");
raw(`_tub = union([box(0.72, 0.7, 0.38, at=(0, 0, 0.19)), box(0.72, 0.18, 0.74, at=(0, 0.27, 0.37)), box(0.16, 0.7, 0.58, at=(0.29, 0, 0.29)), box(0.16, 0.7, 0.58, at=(-0.29, 0, 0.29))])\n  | subsurf(levels=2)`);
part("lounge_a", `_tub | rot(0, 0, 200) | move(2.1, ${f(-4.3)}, 0)`, MAT.boucle, "lounge");
part("lounge_b", `_tub | rot(0, 0, 160) | move(3.4, ${f(-4.3)}, 0)`, MAT.boucle, "lounge");
part("lounge_table", `revolve([(0, 0), (0.16, 0), (0.16, 0.02), (0.05, 0.05), (0.05, 0.42), (0.26, 0.42), (0.26, 0.46), (0, 0.46)], segs=48) | move(2.75, ${f(-3.75)}, 0)`, MAT.travertine, "lounge");
part("plinth", `box(0.44, 0.44, 0.92, at=${S(2.3, 0.46, 1.4)}) | bevel(all, 0.008, segs=2)`, MAT.travertine, "vestibule");
part("plinth_vase", `revolve([(0, 0), (0.08, 0), (0.13, 0.12), (0.1, 0.3), (0.05, 0.38), (0.055, 0.42), (0, 0.42)], segs=40) | move(2.3, ${f(-1.4)}, 0.92)`, MAT.ceramic, "vestibule");
part("plinth_stems", `[${[[0.0, 0.0, 0.3], [0.12, 0.05, 0.25], [-0.1, 0.06, 0.28], [0.05, -0.1, 0.22], [-0.06, -0.08, 0.32]].map(([dx, dz, lean]) => `tube(${p3([[2.3, -1.4, 1.3], [2.3 + dx * 0.5, -1.4 - dz * 0.5, 1.75], [2.3 + dx * 2.2, -1.4 - dz * 2.2, 2.05 + lean]])}, r=0.006)`).join(", ")}]`, MAT.stem, "vestibule");

note("two sconces either side of the front door, outside (zone: open)");
part("sconces", `[cyl(0.06, 0.42, segs=24, at=${S(-2.1, 2.25, -0.36)}), cyl(0.06, 0.42, segs=24, at=${S(2.1, 2.25, -0.36)})]`, light("light_cove"), "lights_open");

note("realism pass 2: the details real rooms have — walnut skirting, a stone window sill, recessed downlights");
const SK = { h: 0.09, t: 0.016 };
const skirt = (w, d, x, z) => `box(${w}, ${d}, ${SK.h}, at=${S(x, SK.h / 2, z)}) | bevel(all, 0.003, segs=1)`;
part("skirting_left", skirt(SK.t, 15.8, -4.5 + SK.t / 2, 8.0), MAT.walnut, "details");
part("skirting_right", skirt(SK.t, 15.8, 4.5 - SK.t / 2, 8.0), MAT.walnut, "details");
part("skirting_back", skirt(8.98, SK.t, 0, 16.0 - SK.t / 2), MAT.walnut, "details");
part("skirting_arch", `[${skirt(2.1, SK.t, -3.45, 2.7 + SK.t / 2)}, ${skirt(2.1, SK.t, 3.45, 2.7 + SK.t / 2)}]`, MAT.walnut, "details");
part("window_sill", `box(2.72, 0.17, 0.05, at=${S(0, 0.475, 15.915)}) | bevel(all, 0.006, segs=2)`, MAT.travertine, "details");
const DOWN = [-1.5, 1.5].flatMap((x) => [4.2, 7.4, 10.6, 13.8].map((z) => [x, z]));
part("downlight_rings", `[${DOWN.map(([x, z]) => `cyl(0.06, 0.012, segs=28, at=${S(x, 4.194, z)})`).join(", ")}]`, MAT.champagne, "details");
part("downlight_lights", `[${DOWN.map(([x, z]) => `cyl(0.044, 0.004, segs=24, at=${S(x, 4.186, z)})`).join(", ")}]`, light("light_down"), "lights_open");

note("realism pass, Checkpoint 2: planters (the plants themselves are CC0 models, src/world/props.js)");
const planter = (name, x, z, profile, mat, soilR, soilY) => {
  part(name, `revolve(${profile}, segs=48) | move(${f(x)}, ${f(-z)}, 0)`, mat, "props");
  part(`${name}_soil`, `cyl(${soilR}, 0.02, segs=36, at=${S(x, soilY, z)})`, MAT.soil, "props");
};
// tall travertine planter for the fern, inside the arch on the left
planter("planter_fern", -3.9, 3.25, "[(0, 0), (0.17, 0), (0.2, 0.02), (0.22, 0.52), (0.235, 0.55), (0.205, 0.55), (0.2, 0.5), (0, 0.5)]", MAT.travertine, 0.2, 0.495);
// a low ceramic bowl for the calathea, between the lounge and the first station
planter("planter_calathea", 3.95, 6.0, "[(0, 0), (0.16, 0), (0.22, 0.04), (0.3, 0.2), (0.32, 0.33), (0.3, 0.33), (0.28, 0.29), (0, 0.29)]", MAT.ceramic, 0.28, 0.285);
// the reference pass: a second bowl at the far end of the station row, for a tall plant
planter("planter_row_end", 3.95, 14.3, "[(0, 0), (0.16, 0), (0.22, 0.04), (0.3, 0.2), (0.32, 0.33), (0.3, 0.33), (0.28, 0.29), (0, 0.29)]", MAT.ceramic, 0.28, 0.285);
// a medium travertine planter for the anthurium, in the back corner beside the basins
planter("planter_anthurium", -3.95, 15.15, "[(0, 0), (0.18, 0), (0.2, 0.02), (0.24, 0.42), (0.25, 0.45), (0.225, 0.45), (0.22, 0.41), (0, 0.41)]", MAT.travertine, 0.22, 0.405);

note("realism pass, Checkpoint 2: tools on the trolley (hair dryer, round brush, comb) and rolled towels on the bed");
const TR = { x: 3.95, z: 13.75, top: 0.76 };
part("dryer", `union([cyl(0.046, 0.2, segs=28, axis=y, at=${S(TR.x, TR.top + 0.046, TR.z - 0.02)}), cyl(0.031, 0.07, segs=24, axis=y, at=${S(TR.x, TR.top + 0.046, TR.z - 0.15)}), cyl(0.019, 0.15, segs=16, axis=x, at=${S(TR.x + 0.09, TR.top + 0.019, TR.z + 0.02)})])`, MAT.dryer, "props");
part("dryer_grille", `cyl(0.04, 0.008, segs=28, axis=y, at=${S(TR.x, TR.top + 0.046, TR.z + 0.084)})`, MAT.champagne, "props");
part("brush_handle", `cyl(0.011, 0.15, segs=12, axis=x, at=${S(TR.x - 0.02, TR.top + 0.025, TR.z + 0.12)})`, MAT.walnut, "props");
part("brush_barrel", `cyl(0.025, 0.1, segs=20, axis=x, at=${S(TR.x + 0.105, TR.top + 0.025, TR.z + 0.12)})`, MAT.bristle, "props");
part("comb", `box(0.17, 0.035, 0.005, at=${S(TR.x - 0.11, TR.top + 0.0025, TR.z - 0.12)})`, MAT.dryer, "props");
const BED = { x: 3.33, y: 0.6, z: 14.9 };
part("towels", `[${[[-0.05, 0.045], [0.05, 0.045], [0, 0.125]].map(([dx, dy]) => `cyl(0.045, 0.3, segs=20, axis=y, at=${S(BED.x + dx, BED.y + dy, BED.z)})`).join(", ")}]`, MAT.towel, "props");

writeFileSync(OUT, `# GENERATED by models/salon.mjs — edit that file, not this one.\n${L.join("\n")}\n`);
console.log(`wrote ${fileURLToPath(OUT)} (${L.length} statements)`);
