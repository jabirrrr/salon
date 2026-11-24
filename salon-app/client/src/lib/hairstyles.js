// Hairstyle templates for the stylist's style note (decision TPL-1, 2026-11-24).
// The list below is the one the developer (Mohamed) supplied on 2026-11-24: 3 categories, 31 service names.
// It still needs Razeen's OK. Notes must describe the STYLE only: never a customer's name, face or anything
// personal (same rule as photos).
// Picking a template writes its name into the note. The server keeps notes to 500 characters.
export const NOTE_MAX = 500;

const group = (category, names) => ({
  category,
  items: names.map((name) => ({ id: `${category}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"), label: name, text: name })),
});

export const HAIRSTYLE_GROUPS = [
  group("Haircuts", ["Basic haircut", "Layer cut", "Step cut", "U-cut", "V-cut", "Bob cut", "Pixie cut", "Feather cut", "Blunt cut", "Fringe or bangs cut", "Trim", "Kids’ haircut"]),
  group("Men’s haircuts", ["Classic haircut", "Fade haircut", "Taper fade", "Crew cut", "Undercut", "Textured crop", "Pompadour", "Buzz cut", "Haircut with styling"]),
  group("Hair styling", ["Blow-dry", "Straightening with iron", "Curling with iron", "Waves", "Updo", "Bun", "Braids", "Ponytail", "Bridal hairstyle", "Party hairstyle"]),
];

const SEP = "; ";
const parts = (draft) => draft.split(SEP).map((s) => s.trim()).filter(Boolean);

/** Is this template already written in the note? */
export const hasTemplate = (draft, tpl) => parts(draft).includes(tpl.text);

/** Add the template to the note (or take it out again if it is already there). Never goes over 500 characters. */
export function toggleTemplate(draft, tpl) {
  const list = parts(draft);
  const next = list.includes(tpl.text) ? list.filter((x) => x !== tpl.text) : [...list, tpl.text];
  const out = next.join(SEP);
  return out.length > NOTE_MAX ? draft : out;
}
