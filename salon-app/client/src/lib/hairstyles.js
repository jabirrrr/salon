// Hairstyle templates for the stylist's style note (decision TPL-1, 2026-11-24).
// DRAFT starter list written by the AI assistant: generic style names only. Mohamed and Razeen should edit it
// (add, remove, reword) before real use. Notes must describe the STYLE only: never a customer's name, face or
// anything personal (same rule as photos).
// A template's `text` is what gets written into the note when the stylist picks it. The server keeps notes to 500 characters.
export const NOTE_MAX = 500;

export const HAIRSTYLE_TEMPLATES = [
  { id: "layers", label: "Layered cut", text: "Layered cut" },
  { id: "bob", label: "Bob", text: "Bob cut" },
  { id: "trim", label: "Trim only", text: "Trim only, keep the length" },
  { id: "fade", label: "Fade", text: "Fade on the sides" },
  { id: "crop", label: "Short crop", text: "Short crop" },
  { id: "fringe", label: "Fringe / bangs", text: "Fringe (bangs)" },
  { id: "balayage", label: "Balayage", text: "Balayage colour" },
  { id: "highlights", label: "Highlights", text: "Highlights" },
  { id: "rootcolour", label: "Root colour", text: "Root colour touch-up" },
  { id: "straight", label: "Smooth / straight", text: "Smooth, straight finish" },
  { id: "curls", label: "Curls / waves", text: "Curls / waves finish" },
  { id: "updo", label: "Updo", text: "Updo" },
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
