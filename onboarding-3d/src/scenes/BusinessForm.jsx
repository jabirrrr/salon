// Scene 2 — "The front desk". The salon, its branches and opening hours, and the booking rules: the real fields of the
// orgs, branches and branch_hours tables (salon-app/src/db/migrations/001_core.sql). Saved only in this prototype:
// the server has no route for them yet (a separate approval).
import { useMemo, useState } from "react";
import { Building2, ChevronDown, Plus, Trash2 } from "lucide-react";
import GlassPanel, { PanelFooter } from "../ui/GlassPanel.jsx";
import { Field, Input, TextArea, Select, Section, fid, focusField } from "../ui/fields.jsx";
import { flow, useFlow } from "../onboarding/store.js";
import { checkBusinessForm, emptyBranch, defaultHours, MAX_BRANCHES, RULE_LIMITS, SALON_NAME_MAX, tenDigits, WEEKDAYS } from "../lib/rules.js";
import { dayLong, dayName, timeChoices } from "../lib/time.js";

const sectionOf = (path) => (path.startsWith("hours") ? "hours" : path.startsWith("rules") ? "rules" : "salon");
const spaced = (d) => (d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function hoursSummary(branches) {
  const days = (br) => WEEKDAYS.filter((d) => br.hours[d]?.open).length;
  if (branches.length === 1) {
    const br = branches[0];
    const first = WEEKDAYS.find((d) => br.hours[d]?.open);
    return first ? `Open ${plural(days(br), "day", "days")} a week · ${dayName(first)} ${br.hours[first].from}–${br.hours[first].to}` : "No open days yet";
  }
  return branches.map((br) => `${br.name.trim() || "Unnamed"}: ${plural(days(br), "day", "days")}`).join(" · ");
}

function PhoneBox({ id, value, onChange, error, help }) {
  return (
    <div className="field-group">
      <span className="field-prefix" aria-hidden="true">+91</span>
      <Input id={id} value={spaced(value)} onChange={(v) => onChange(tenDigits(v))} inputMode="numeric" autoComplete="tel-national"
        placeholder="For example: 90000 00101" error={error} help={help} aria-label="Branch phone, 10 digits" />
    </div>
  );
}

function BranchCard({ br, index, open, onToggle, errors, onChange, onRemove }) {
  const p = `branch.${br.key}`;
  const bad = ["name", "area", "address", "phone"].some((f) => errors[`${p}.${f}`]);
  const sub = [br.area.trim(), br.phone && `+91 ${spaced(br.phone)}`].filter(Boolean).join(" · ") || "Name, area, address and phone";
  return (
    <div className={`rounded-2xl border bg-white/55 ${bad ? "border-error/60" : "hairline"}`}>
      <button type="button" aria-expanded={open ? "true" : "false"} onClick={onToggle}
        className="focus-ring flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand text-bronze" aria-hidden="true"><Building2 size={16} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{br.name.trim() || `Branch ${index + 1}`}</span>
          <span className="t-help block truncate">{sub}</span>
        </span>
        {bad && !open && <span className="rounded-full bg-error-soft px-2 py-0.5 text-[12px] font-medium text-error">Needs a look</span>}
        <ChevronDown size={18} className={`shrink-0 text-brown transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="space-y-4 px-4 pb-4">
          <Field id={fid(`${p}.name`)} label="Branch name" error={errors[`${p}.name`]}>
            <Input id={fid(`${p}.name`)} value={br.name} onChange={(v) => onChange({ name: v })} maxLength={60} placeholder="For example: Anna Nagar" error={errors[`${p}.name`]} />
          </Field>
          <Field id={fid(`${p}.area`)} label="Area" error={errors[`${p}.area`]}>
            <Input id={fid(`${p}.area`)} value={br.area} onChange={(v) => onChange({ area: v })} maxLength={60} placeholder="For example: Anna Nagar West" error={errors[`${p}.area`]} />
          </Field>
          <Field id={fid(`${p}.address`)} label="Address" error={errors[`${p}.address`]}>
            <TextArea id={fid(`${p}.address`)} value={br.address} onChange={(v) => onChange({ address: v })} rows={2} maxLength={200}
              autoComplete="street-address" placeholder="Door number, street, city, PIN code" error={errors[`${p}.address`]} />
          </Field>
          <Field id={fid(`${p}.phone`)} label="Branch phone" help="The number customers call. 10 digits." error={errors[`${p}.phone`]}>
            <PhoneBox id={fid(`${p}.phone`)} value={br.phone} onChange={(v) => onChange({ phone: v })} error={errors[`${p}.phone`]} help="The number customers call. 10 digits." />
          </Field>
          {onRemove && (
            <button type="button" className="btn btn-ghost btn-sm focus-ring -ml-2 text-error" onClick={onRemove}>
              <Trash2 size={15} aria-hidden="true" />Remove this branch
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function DayRow({ branchKey, d, h, error, onChange, times }) {
  const base = `hours.${branchKey}.${d}`;
  return (
    <div className="px-3 py-2.5">
      <div className="grid grid-cols-[42px_40px_1fr] items-center gap-3">
        <span className="text-[14px] font-medium" title={dayLong(d)}>{dayName(d)}</span>
        <button id={fid(`${base}.open`)} type="button" role="switch" aria-checked={h.open ? "true" : "false"}
          aria-label={`${dayLong(d)}: ${h.open ? "open" : "closed"}`} onClick={() => onChange({ open: !h.open })}
          className="focus-ring -m-1 rounded-full p-1"><span className="switch" /></button>
        {h.open ? (
          <div className="flex items-center gap-2">
            <Select id={fid(`${base}.from`)} value={h.from} onChange={(v) => onChange({ from: v })} aria-label={`${dayLong(d)} opens at`}
              options={times.map((t) => ({ value: t, label: t }))} className="field-sm" />
            <span className="text-brown" aria-hidden="true">–</span>
            <Select id={fid(base)} value={h.to} onChange={(v) => onChange({ to: v })} aria-label={`${dayLong(d)} closes at`}
              options={times.map((t) => ({ value: t, label: t }))} className="field-sm" error={error} />
          </div>
        ) : <span className="text-[14px] text-brown">Closed</span>}
      </div>
      {error && <p className="mt-1 pl-[94px] text-[13px] leading-5 text-error">{error}</p>}
    </div>
  );
}

export default function BusinessForm() {
  const b = useFlow((s) => s.draft.business);
  const [open, setOpen] = useState("salon");
  const [branchOpen, setBranchOpen] = useState(b.branches[0]?.key ?? null);
  const [hoursFor, setHoursFor] = useState(b.branches[0]?.key ?? null);
  const [tried, setTried] = useState(false);
  const errors = useMemo(() => (tried ? checkBusinessForm(b).errors : {}), [b, tried]);

  const set = (fn) => flow.updateDraft((d) => ({ ...d, business: fn(d.business) }));
  const setBranch = (key, patch) => set((x) => ({ ...x, branches: x.branches.map((br) => (br.key === key ? { ...br, ...patch } : br)) }));
  const setDay = (key, d, patch) => set((x) => ({
    ...x, branches: x.branches.map((br) => (br.key === key ? { ...br, hours: { ...br.hours, [d]: { ...br.hours[d], ...patch } } } : br)),
  }));
  const hb = b.branches.find((br) => br.key === hoursFor) ?? b.branches[0];
  const times = timeChoices(WEEKDAYS.flatMap((d) => [hb.hours[d].from, hb.hours[d].to]));

  const addBranch = () => {
    const key = flow.newKey("b");
    set((x) => ({ ...x, branches: [...x.branches, { ...emptyBranch(key), hours: structuredClone(x.branches[0]?.hours ?? defaultHours()) }] }));
    setBranchOpen(key);
    focusField(`branch.${key}.name`);
  };
  // Removing a branch also takes it off everyone who worked there and off branch-only services.
  const removeBranch = (key) => {
    flow.updateDraft((d) => ({
      ...d,
      business: { ...d.business, branches: d.business.branches.filter((br) => br.key !== key) },
      team: d.team.map((p) => ({ ...p, branchKeys: p.branchKeys.filter((k) => k !== key), shifts: p.shifts.filter((r) => r.branch !== key) })),
      menu: d.menu.map((s) => (s.where === key ? { ...s, where: "" } : s)),
    }));
    if (hoursFor === key) setHoursFor(b.branches.find((br) => br.key !== key)?.key);
  };
  const sameEveryDay = () => {
    const mon = WEEKDAYS.map((d) => hb.hours[d]).find((h) => h.open) ?? { from: "10:00", to: "20:00" };
    set((x) => ({ ...x, branches: x.branches.map((br) => (br.key === hb.key
      ? { ...br, hours: Object.fromEntries(WEEKDAYS.map((d) => [d, br.hours[d].open ? { ...br.hours[d], from: mon.from, to: mon.to } : br.hours[d]])) }
      : br)) }));
  };
  const copyToAll = () => set((x) => ({ ...x, branches: x.branches.map((br) => ({ ...br, hours: structuredClone(hb.hours) })) }));

  const reveal = (path) => {
    const parts = path.split(".");
    setOpen(sectionOf(path));
    if (path.startsWith("branch.")) setBranchOpen(parts[1]);
    if (path.startsWith("hours.")) setHoursFor(parts[1]);
    focusField(path.startsWith("hours.") && parts.length === 2 ? `hours.${parts[1]}.1.open` : path);
  };
  const onContinue = () => {
    const c = checkBusinessForm(b);
    setTried(true);
    if (c.ok) flow.next();
    else reveal(Object.keys(c.errors)[0]);
  };
  const attention = (sec) => Object.keys(errors).some((k) => sectionOf(k) === sec);
  const toggle = (sec) => setOpen(open === sec ? "" : sec);
  const r = b.rules;

  return (
    <GlassPanel index={1} errors={tried ? errors : null} onPickError={reveal}
      footer={<PanelFooter onBack={() => flow.back()} onContinue={onContinue} />}>
      <Section id="sec-salon" title="Salon and branches" open={open === "salon"} onToggle={() => toggle("salon")} attention={attention("salon")}
        summary={`${b.salonName.trim() || "No name yet"} · ${plural(b.branches.length, "branch", "branches")}`}>
        <Field id={fid("salonName")} label="Salon name" help="As your customers know it." error={errors.salonName}>
          <Input id={fid("salonName")} value={b.salonName} onChange={(v) => set((x) => ({ ...x, salonName: v }))} maxLength={SALON_NAME_MAX}
            autoComplete="organization" placeholder="For example: Maison Aura" error={errors.salonName} help="As your customers know it." />
        </Field>
        <div className="space-y-3">
          <p className="t-label mb-0">Branches</p>
          {b.branches.map((br, i) => (
            <BranchCard key={br.key} br={br} index={i} errors={errors} open={branchOpen === br.key}
              onToggle={() => setBranchOpen(branchOpen === br.key ? null : br.key)}
              onChange={(patch) => setBranch(br.key, patch)} onRemove={b.branches.length > 1 ? () => removeBranch(br.key) : null} />
          ))}
          {b.branches.length < MAX_BRANCHES && (
            <button type="button" className="btn btn-secondary btn-sm focus-ring" onClick={addBranch}><Plus size={16} aria-hidden="true" />Add another branch</button>
          )}
        </div>
      </Section>

      <Section id="sec-hours" title="Opening hours" summary={hoursSummary(b.branches)} open={open === "hours"} onToggle={() => toggle("hours")} attention={attention("hours")}>
        {b.branches.length > 1 && (
          <div role="radiogroup" aria-label="Branch" className="flex flex-wrap gap-2">
            {b.branches.map((br) => (
              <button key={br.key} type="button" role="radio" aria-checked={br.key === hb.key ? "true" : "false"} className="chip focus-ring" onClick={() => setHoursFor(br.key)}>
                {br.name.trim() || "Unnamed branch"}
              </button>
            ))}
          </div>
        )}
        {errors[`hours.${hb.key}`] && <p id={fid(`hours.${hb.key}`)} tabIndex={-1} className="text-[13px] text-error outline-none">{errors[`hours.${hb.key}`]}</p>}
        <div className="divide-y divide-[rgb(200_169_106/.28)] rounded-2xl border hairline bg-white/55">
          {WEEKDAYS.map((d) => (
            <DayRow key={d} branchKey={hb.key} d={d} h={hb.hours[d]} times={times} error={errors[`hours.${hb.key}.${d}`]} onChange={(patch) => setDay(hb.key, d, patch)} />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary btn-sm focus-ring" onClick={sameEveryDay}>Same hours every open day</button>
          {b.branches.length > 1 && <button type="button" className="btn btn-secondary btn-sm focus-ring" onClick={copyToAll}>Copy to all branches</button>}
        </div>
      </Section>

      <Section id="sec-rules" title="Booking rules" open={open === "rules"} onToggle={() => toggle("rules")} attention={attention("rules")}
        summary={`Late cancel ${r.lateCancelHours} h · book ${r.bookAheadDays} days ahead · ${r.minNoticeMinutes} min notice`}>
        <p className="t-help">These start at the usual values. Change them only if your salon works differently.</p>
        {[
          ["lateCancelHours", "Late cancellation", "hours before the visit", "A cancellation closer to the visit than this counts as late."],
          ["bookAheadDays", "Customers can book up to", "days ahead", "How far ahead a booking can be made."],
          ["minNoticeMinutes", "Minimum notice", "minutes", "The soonest a customer can book from now."],
        ].map(([k, label, unit, help]) => {
          const [min, max] = RULE_LIMITS[k];
          const id = fid(`rules.${k}`);
          return (
            <Field key={k} id={id} label={label} help={`${help} From ${min} to ${max}.`} error={errors[`rules.${k}`]}>
              <div className="flex items-center gap-3">
                <Input id={id} value={String(r[k])} inputMode="numeric" className="w-28"
                  onChange={(v) => set((x) => ({ ...x, rules: { ...x.rules, [k]: v.replace(/[^\d]/g, "").slice(0, 3) } }))}
                  error={errors[`rules.${k}`]} help={`${help} From ${min} to ${max}.`} />
                <span className="text-[15px] text-brown">{unit}</span>
              </div>
            </Field>
          );
        })}
      </Section>
    </GlassPanel>
  );
}
