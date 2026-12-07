// SAMPLE service list and combo packages (developer 2026-12-07) — TEST DATA to try the product with a full menu.
// Prices (₹) and minutes are made-up estimates, not the salon's real prices. Loaded only by `npm run seed:catalog`
// (src/db/seed-catalog.js), never by the base seed, so the tests' small menu stays as it is.
// audience: who the service is for (men / women / all), as on the Services page and on WhatsApp.
// A combo is one booking (one stylist, the total time) at a combo price, about 15% below the separate prices.
// Combo items are service names; an array inside `items` is a choice: ["Beard Design", "Classic Shave"].

const s = (category, audience) => (name, minutes, price, description) => ({ name, minutes, price, category, audience, description });

const cut = s("Haircuts", "men");
const cutAll = s("Haircuts", "all");
const beard = s("Beard and shave", "men");
const spa = s("Hair spa", "all");
const colourMen = s("Hair colour", "men");
const colour = s("Hair colour", "all");
const treat = s("Hair treatments", "all");
const face = s("Face care", "all");
const massage = s("Massage", "all");
const detan = s("De-tan", "all");
const wax = s("Waxing", "all");
const nails = s("Nail care", "all");
const groom = s("Groom styling", "men");

export const CATEGORY_ORDER = ["Haircuts", "Beard and shave", "Hair spa", "Hair colour", "Hair treatments", "Face care",
  "Massage", "De-tan", "Waxing", "Nail care", "Groom styling", "Combos"];

export const SAMPLE_SERVICES = [
  cut("Classic Haircut", 30, 300, "Scissor and clipper cut with a neat finish."),
  cut("Taper Haircut", 40, 400, "Sides tapered short, length kept on top."),
  cut("Skin Fade Haircut", 45, 500, "Fade down to the skin, blended into the top."),
  cut("Mullet Haircut", 45, 550, "Short front and sides, longer at the back."),
  cut("Head Shave", 30, 250, "Full head shave with a razor finish."),
  cutAll("Kids Haircut", 25, 250, "Simple haircut for children under 12."),
  cutAll("Hair Wash and Styling", 20, 200, "Shampoo, conditioner and a blow-dry style."),

  beard("Beard Trim", 20, 150, "Beard shaped and trimmed to length."),
  beard("Beard Design", 30, 250, "Beard lined and shaped to a chosen style."),
  beard("Classic Shave", 25, 200, "Clean shave with foam and razor."),
  beard("Hot Towel Shave", 35, 350, "Hot towel, pre-shave oil and a close razor shave."),

  spa("Repair Hair Spa", 45, 900, "Deep conditioning spa for dry or damaged hair."),
  spa("Dandruff Control Hair Spa", 45, 1000, "Scalp cleanse and treatment for dandruff."),
  spa("Anti Hair Fall Spa", 45, 1100, "Scalp massage and treatment to reduce hair fall."),
  spa("Protein Hair Treatment", 60, 1500, "Protein mask to strengthen weak hair."),
  spa("Detox Scalp Treatment", 45, 1200, "Clears build-up and refreshes the scalp."),

  colourMen("Beard Colour", 20, 300, "Even colour for the beard."),
  colourMen("Moustache Colour", 10, 150, "Even colour for the moustache."),
  colour("Global Hair Colour – Short", 60, 1200, "One colour all over, short hair."),
  colour("Global Hair Colour – Medium", 90, 1800, "One colour all over, shoulder-length hair."),
  colour("Global Hair Colour – Long", 120, 2500, "One colour all over, long hair."),
  colour("Hair Highlights", 90, 2000, "Lighter streaks through the hair."),
  colour("Fashion Colour", 120, 2800, "Bold shades such as blue, red or ash."),

  treat("Keratin Treatment – Short", 120, 3500, "Smooth, frizz-free finish for short hair."),
  treat("Keratin Treatment – Medium", 150, 4500, "Smooth, frizz-free finish for shoulder-length hair."),
  treat("Keratin Treatment – Long", 180, 5500, "Smooth, frizz-free finish for long hair."),
  treat("Smoothening – Short", 120, 3000, "Straighter, softer hair for short lengths."),
  treat("Smoothening – Medium", 150, 4000, "Straighter, softer hair for shoulder-length hair."),

  face("Charcoal Clean Up", 30, 600, "Charcoal cleanse to clear oil and dirt."),
  face("Gold Clean Up", 30, 700, "Quick gold clean-up for a fresh glow."),
  face("Oil Control Clean Up", 30, 650, "Clean-up for oily skin."),
  face("Gold Facial", 60, 1500, "Full gold facial with massage and mask."),
  face("Diamond Facial", 75, 2200, "Premium facial for a bright finish."),
  face("Hydrating Facial", 60, 1600, "Moisture-rich facial for dry skin."),
  face("De Tan Facial", 60, 1400, "Facial that lifts sun tan."),
  face("Anti Aging Facial", 75, 2500, "Firming facial for fine lines."),

  massage("Head Oil Massage", 20, 250, "Warm oil head massage."),
  massage("Head Massage", 30, 300, "Relaxing head and shoulder massage."),
  massage("Signature Head Massage", 30, 400, "Longer head, neck and shoulder massage."),
  massage("Foot Massage", 30, 400, "Relaxing foot and calf massage."),

  detan("Face and Neck De Tan", 20, 400, "De-tan pack for face and neck."),
  detan("Half Arms De Tan", 20, 350, "De-tan pack for the lower arms."),
  detan("Full Arms De Tan", 30, 500, "De-tan pack for the full arms."),
  detan("Feet De Tan", 20, 350, "De-tan pack for the feet."),

  wax("Nose Wax", 10, 100, "Quick wax for nose hair."),
  wax("Ear Wax", 10, 100, "Quick wax for ear hair."),

  nails("Cut and File – Hands", 15, 150, "Nails cut and filed, hands."),
  nails("Cut and File – Feet", 15, 150, "Nails cut and filed, feet."),
  nails("Deluxe Manicure", 40, 600, "Soak, nail care, scrub and massage for the hands."),
  nails("Signature Manicure", 50, 900, "Deluxe manicure plus a mask and longer massage."),
  nails("Deluxe Pedicure", 45, 700, "Soak, nail care, scrub and massage for the feet."),
  nails("Signature Pedicure", 60, 1000, "Deluxe pedicure plus a mask and longer massage."),

  groom("Classic Groom Styling", 60, 2500, "Wedding-day hair and beard styling."),
  groom("HD Groom Styling", 90, 4000, "Wedding-day styling with HD finishing for photos."),
];

const BEARD_OR_SHAVE = ["Beard Design", "Classic Shave"];
const combo = (name, audience, minutes, price, items) => ({ name, audience, minutes, price, items, category: "Combos" });

export const SAMPLE_COMBOS = [
  combo("Fresh Cut Combo", "men", 90, 749, ["Classic Haircut", "Beard Trim", "Head Oil Massage", "Hair Wash and Styling"]),
  combo("De Tan Refresh Combo", "men", 110, 1049, ["Classic Haircut", "Beard Design", "Face and Neck De Tan", "Head Massage"]),
  combo("Clean Groom Combo", "men", 80, 899, ["Classic Haircut", "Beard Trim", "Charcoal Clean Up"]),
  combo("Colour Upgrade Combo", "men", 130, 1749, ["Classic Haircut", "Beard Trim", "Global Hair Colour – Short", "Face and Neck De Tan"]),
  combo("Facial Groom Combo", "men", 110, 1649, ["Classic Haircut", "Beard Trim", "Gold Facial"]),
  combo("Scalp Care Combo", "men", 125, 1749, ["Classic Haircut", "Beard Trim", "Anti Hair Fall Spa", "Full Arms De Tan"]),
  combo("Protein Recovery Combo", "men", 130, 1999, ["Classic Haircut", "Beard Trim", "Protein Hair Treatment", "Face and Neck De Tan"]),
  combo("Glow and Relax Combo", "men", 130, 1949, ["Classic Haircut", "Beard Trim", "Hydrating Facial", "Head Oil Massage"]),
  combo("Detox Makeover Combo", "men", 115, 1749, ["Classic Haircut", "Beard Trim", "Face and Neck De Tan", "Detox Scalp Treatment"]),
  combo("Premium Groom Combo", "men", 180, 2749, ["Skin Fade Haircut", "Beard Design", "Repair Hair Spa", "Hydrating Facial"]),
  combo("Mani Pedi Refresh", "all", 85, 1099, ["Deluxe Manicure", "Deluxe Pedicure"]),
  combo("Luxury Care Ritual", "all", 140, 1949, ["Signature Manicure", "Signature Pedicure", "Foot Massage"]),
  combo("Radiance Revival", "all", 125, 2649, ["Detox Scalp Treatment", "Hydrating Facial", "Half Arms De Tan"]),
  combo("Wedding Groom Essential", "men", 195, 2899, ["Classic Haircut", BEARD_OR_SHAVE, "Full Arms De Tan", "Repair Hair Spa", "Gold Facial"]),
  combo("Wedding Groom Premium", "men", 225, 4299, ["Classic Haircut", BEARD_OR_SHAVE, "Protein Hair Treatment", "Full Arms De Tan", "Anti Aging Facial"]),
  combo("Wedding Groom Luxury", "men", 270, 4549, ["Skin Fade Haircut", "Hot Towel Shave", "Detox Scalp Treatment", "Full Arms De Tan", "Diamond Facial", "Deluxe Manicure"]),
];

/** "Classic Haircut + Beard Design or Classic Shave + …" */
export const itemsText = (items) => items.map((x) => (Array.isArray(x) ? x.join(" or ") : x)).join(" + ");

/** The combo's description: what it includes (the choice spelled out) and that the price is a sample. */
export const comboDescription = (c) => `Includes ${itemsText(c.items)}.${c.items.some(Array.isArray) ? " The customer picks one where it says \"or\"." : ""} Sample combo price.`;
