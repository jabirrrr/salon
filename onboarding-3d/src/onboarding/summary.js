// One-line summaries of what the owner has set up, shared by the finale ("Your salon is ready") and the phone's
// journey card during camera moves (src/ui/JourneyCard.jsx).
import { WEEKDAYS } from "../lib/rules.js";

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const hoursSet = (business) => business.branches.length > 0 && business.branches.every((br) => WEEKDAYS.some((d) => br.hours[d]?.open));

/** step 1 (front desk), 2 (team) or 3 (menu): what was entered, in a few words */
export function stepSummary(step, draft) {
  const b = draft.business;
  if (step === 1) return [b.salonName.trim() || null, plural(b.branches.length, "branch", "branches"), hoursSet(b) ? "hours set" : null].filter(Boolean).join(" · ");
  if (step === 2) return plural(draft.team.length, "person", "people");
  if (step === 3) return plural(draft.menu.length, "service", "services");
  return "";
}

/** the finale's line: "2 branches · 4 people · 70 services · opening hours set" */
export function salonSummary(draft) {
  const b = draft.business;
  return [plural(b.branches.length, "branch", "branches"), plural(draft.team.length, "person", "people"),
    plural(draft.menu.length, "service", "services"), hoursSet(b) ? "opening hours set" : null].filter(Boolean).join(" · ");
}
