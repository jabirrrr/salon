// Colour schemes for the salon, compared live on the look-dev page. A scheme recolours materials by name; anything it
// doesn't name keeps the model's own colour (so "Champagne" = the look approved at Gate A).
// The material names: plaster (walls), ceiling, floor, lacquer (counter drawers), travertine (desk, ledges, tables), niche (the product wall),
// oak (fluted panel, cabinets, bed base), walnut (trolley, book), leather (all chairs, bed cushion),
// boucle (lounge chairs, stools), champagne (all metal).
export const SCHEMES = {
  // the reference pass (2026-12-15): Mohamed's brief and photo, warm Mediterranean luxury. Ivory walls, a soft white
  // ceiling, a sandstone desk, caramel leather, champagne gold, a light warm-white glossy floor; walnut kept sparing
  mediterranean: {
    label: "Mediterranean",
    note: "Warm ivory, sandstone, caramel leather and champagne gold, a light glossy floor. (Chosen.)",
    colors: { plaster: "#f3efe6", ceiling: "#faf8f3", travertine: "#d2c6b4", niche: "#d6cab8", leather: "#a96f4f", walnut: "#79543b", oak: "#b8987a", boucle: "#efe8dc", champagne: "#c5a46d", floor: "#ece4d6", lacquer: "#ece5d9" },
  },
  champagne: {
    label: "Champagne",
    note: "Ivory, travertine and champagne gold: the look you approved.",
    colors: {},
  },
  walnut: {
    label: "Walnut & cognac",
    note: "Darker wood, cognac leather chairs, antique brass: richer and warmer. (Chosen before the reference pass.)",
    colors: { plaster: "#f3ece2", oak: "#8d6446", walnut: "#4f3426", leather: "#b67b4c", boucle: "#e7ddcd", travertine: "#e3d4bc", niche: "#d9c4a3", champagne: "#b58f50" },
  },
  sage: {
    label: "Sage & brass",
    note: "A soft sage product wall and lounge, ivory chairs, bright brass: fresh and calm.",
    colors: { plaster: "#f2f0e8", niche: "#b3bda4", oak: "#cdbf9f", boucle: "#cbd2bd", leather: "#efe9dd", travertine: "#e5ded0", champagne: "#c39d57" },
  },
  blush: {
    label: "Blush & clay",
    note: "Blush chairs, a clay product wall, rosy plaster: soft and romantic.",
    colors: { plaster: "#f6eae2", niche: "#d9ae99", oak: "#d6b49c", leather: "#ebcfc2", boucle: "#f0dfd4", travertine: "#ecdbcd", champagne: "#cda872" },
  },
};
export const SCHEME_IDS = Object.keys(SCHEMES);
/** The reference pass (2026-12-15): Mediterranean, after Mohamed's brief and photo (Walnut & cognac before it). The
 *  others stay for comparison on the look-dev page. */
export const DEFAULT_SCHEME = "mediterranean";

/** Recolours the named materials; the first call remembers each material's own colour so it can be restored. */
export function applyScheme(materials, id) {
  const colors = SCHEMES[id]?.colors ?? {};
  for (const [name, m] of Object.entries(materials)) {
    if (!m.color) continue;
    m.userData.baseColor ??= m.color.clone();
    if (colors[name]) m.color.set(colors[name]);   // a display (sRGB) colour, converted for lighting by three.js
    else m.color.copy(m.userData.baseColor);
  }
}

export const isScheme = (id) => SCHEME_IDS.includes(id);
