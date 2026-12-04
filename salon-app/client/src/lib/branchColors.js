// One colour per branch, used on every page and in every filter (palette sheet "Branches", decision THEME-2).
// Fixed order, checked with the dataviz validator: every neighbour passes the colour-blind and normal-vision checks.
// Orange and gold are under 3:1 on white, so a branch colour always comes with the branch name beside it.
export const BRANCH_COLORS = {
  north: "#4f5bd5",
  central: "#e07b39",
  south: "#159a86",
  east: "#b8901a",
  west: "#c2417a",
};
const SPARE = ["#4f5bd5", "#e07b39", "#159a86", "#b8901a", "#c2417a"];

/** The branch's colour; a branch not in the list gets a palette colour from its id (the same on every page). */
const hash = (s) => [...String(s)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
export const branchColor = (id) => BRANCH_COLORS[id] ?? SPARE[hash(id) % SPARE.length];
