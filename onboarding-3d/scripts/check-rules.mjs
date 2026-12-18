// Self-check of the onboarding rules, without a browser. Run: npm run check
// Each line is one rule from the plan (§5); the business rules come from the database constraints.
import {
  checkBusinessForm, emptyBusiness, defaultHours, tenDigits,
  checkTeam, emptyPerson, suggestShifts, branchForShifts,
  checkMenu, emptyService, checkServiceForm, samplePricesLeft, groupByCategory,
} from "../src/lib/rules.js";
import { SAMPLE_MENU } from "../src/lib/sampleMenu.js";

let pass = 0;
let fail = 0;
const check = (name, ok, info = "") => {
  if (ok) pass += 1; else fail += 1;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${ok || !info ? "" : `  -> ${info}`}`);
};

// ---------- business (orgs, branches, branch_hours) ----------
const b0 = emptyBusiness();
const e0 = checkBusinessForm(b0).errors;
check("empty business: salon name and the branch's name, area, address and phone are required",
  ["salonName", "branch.b1.name", "branch.b1.area", "branch.b1.address", "branch.b1.phone"].every((k) => e0[k]), Object.keys(e0).join(", "));
check("the first error is the first field on screen (salon name)", Object.keys(e0)[0] === "salonName");
const good = { ...b0, salonName: "Maison Aura", branches: [{ ...b0.branches[0], name: "Anna Nagar", area: "Anna Nagar West", address: "12, 2nd Avenue", phone: "9000000101" }] };
check("a complete business passes", checkBusinessForm(good).ok, JSON.stringify(checkBusinessForm(good).errors));
check("two branches with the same name (any case, extra space) are refused (UNIQUE org_id, name)",
  !!checkBusinessForm({ ...good, branches: [...good.branches, { ...good.branches[0], key: "b2", name: "anna nagar " }] }).errors["branch.b2.name"]);
check("closing before opening is refused (branch_hours CHECK close_time > open_time)",
  !!checkBusinessForm({ ...good, branches: [{ ...good.branches[0], hours: { ...good.branches[0].hours, 3: { open: true, from: "20:00", to: "10:00" } } }] }).errors["hours.b1.3"]);
check("a branch with no open day is refused",
  !!checkBusinessForm({ ...good, branches: [{ ...good.branches[0], hours: Object.fromEntries(Object.entries(defaultHours()).map(([d, h]) => [d, { ...h, open: false }])) }] }).errors["hours.b1"]);
check("late cancellation 0 hours is refused (1–168)", !!checkBusinessForm({ ...good, rules: { ...good.rules, lateCancelHours: 0 } }).errors["rules.lateCancelHours"]);
check("booking 61 days ahead is refused (1–60)", !!checkBusinessForm({ ...good, rules: { ...good.rules, bookAheadDays: 61 } }).errors["rules.bookAheadDays"]);
check("minimum notice 0 minutes is allowed (0–240)", !checkBusinessForm({ ...good, rules: { ...good.rules, minNoticeMinutes: 0 } }).errors["rules.minNoticeMinutes"]);
check("phone box: a pasted +91 is dropped, 10 digits kept", tenDigits("+91 90000 00101") === "9000000101");

// ---------- team (AddPersonModal + StaffModal rules) ----------
const keys = ["b1"];
const person = (o) => ({ ...emptyPerson("p1", keys), name: "Priya K", email: "priya@salon.example", ...o });
check("a complete receptionist passes", checkTeam([person({ role: "receptionist" })], keys).ok);
check("an empty team is refused", !!checkTeam([], keys).errors.team);
check("a one-letter name is refused (2–30 characters)", !!checkTeam([person({ name: "P" })], keys).errors["person.p1.name"]);
check("two people with the same name (any case) are refused",
  !!checkTeam([person({}), { ...person({}), key: "p2", name: "priya k", email: "other@salon.example" }], keys).errors["person.p2.name"]);
check("an email without a domain is refused", !!checkTeam([person({ email: "priya@" })], keys).errors["person.p1.email"]);
check("at least one branch is required", !!checkTeam([person({ branchKeys: [] })], keys).errors["person.p1.branches"]);
const shifts = suggestShifts("branchHours", branchForShifts({ key: "b1", hours: defaultHours() }), []);
check("quick fill gives one shift per open day from the branch hours (Sunday until 18:00)", shifts.length === 7 && shifts[6].end === "18:00", JSON.stringify(shifts.at(-1)));
check("a stylist with those shifts passes", checkTeam([person({ role: "stylist", shifts })], keys).ok);
check("two shifts that overlap on one day are refused",
  Object.keys(checkTeam([person({ role: "stylist", shifts: [...shifts, { weekday: 1, branch: "b1", start: "12:00", end: "14:00" }] })], keys).errors).some((k) => k.startsWith("person.p1.shift.")));

// ---------- menu (ServiceModal + checkServiceForm rules) ----------
const sample = SAMPLE_MENU.map((x, i) => ({ ...emptyService(`m${i}`), ...x }));
const sampleCheck = checkMenu(sample, keys);
check("all 70 sample services pass the real service rules", SAMPLE_MENU.length === 70 && sampleCheck.ok, JSON.stringify(Object.entries(sampleCheck.errors).slice(0, 3)));
check("minutes must come in steps of 5", !!checkServiceForm({ name: "Trim", minutes: 42, price: 100 }).errors?.minutes);
check("a service must say who it's for", !!checkMenu([{ ...emptyService("m1"), name: "Trim", minutes: "30", price: "100" }], keys).errors["service.m1.audience"]);
check("two services with the same name (any case) are refused",
  !!checkMenu([{ ...emptyService("m1"), name: "Trim", minutes: 30, price: 100, audience: "men" }, { ...emptyService("m2"), name: "trim", minutes: 30, price: 100, audience: "men" }], keys).errors["service.m2.name"]);
check("a service offered only at a branch that was removed is caught",
  !!checkMenu([{ ...emptyService("m1"), name: "Trim", minutes: 30, price: 100, audience: "men", where: "b9" }], keys).errors["service.m1.where"]);
check("sample prices are counted until the owner changes them", samplePricesLeft([{ sample: true }, { sample: false }, { sample: true }]) === 2);
const groups = groupByCategory(SAMPLE_MENU);
check("categories come in menu order (12; Haircuts first, Combos last)", groups.length === 12 && groups[0].category === "Haircuts" && groups.at(-1).category === "Combos");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
