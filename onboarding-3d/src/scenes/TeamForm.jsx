// Scene 3 — "The styling stations". The real "Add a person" form (salon-app/client/src/pages/Setup.jsx, AddPersonModal
// and StaffModal): name shown in the app, role, email, branches, WhatsApp chats for receptionists and branch managers,
// weekly shifts for stylists with the real one-click "branch hours, every open day". Later: POST /api/staff, then
// PUT /api/staff/:id with the shifts; each person gets a temporary password, shown once on the last scene.
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Plus, Trash2, UserPlus, Wand2 } from "lucide-react";
import GlassPanel, { PanelFooter } from "../ui/GlassPanel.jsx";
import { Chips, Field, Initials, Input, Select, Switch, fid, focusField } from "../ui/fields.jsx";
import { flow, useFlow } from "../onboarding/store.js";
import { branchForShifts, checkTeam, CHAT_ROLES, emptyPerson, roleLabel, ROLES, stylistsWithoutShifts, suggestShifts, WEEKDAYS } from "../lib/rules.js";
import { dayLong, dayName, timeChoices } from "../lib/time.js";

function Shifts({ p, branches, errors, onChange }) {
  const k = `person.${p.key}`;
  const mine = branches.filter((b) => p.branchKeys.includes(b.key));
  const times = timeChoices(p.shifts.flatMap((r) => [r.start, r.end])).map((t) => ({ value: t, label: t }));
  const one = mine.length === 1;
  const setRow = (i, patch) => onChange({ shifts: p.shifts.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const addRow = () => {
    const last = p.shifts[p.shifts.length - 1];
    onChange({ shifts: [...p.shifts, { weekday: last ? Math.min(7, last.weekday + 1) : 1, branch: last?.branch ?? mine[0]?.key ?? "", start: last?.start ?? "10:00", end: last?.end ?? "19:00" }] });
  };
  return (
    <fieldset className="min-w-0">
      <legend className="t-label">Weekly shifts</legend>
      {!mine.length ? <p className="t-help">Pick where they work first.</p> : (
        <>
          <div className="flex flex-wrap gap-2">
            {mine.map((br) => (
              <button key={br.key} type="button" className="btn btn-secondary btn-sm focus-ring"
                onClick={() => onChange({ shifts: suggestShifts("branchHours", branchForShifts(br), p.shifts) })}>
                <Wand2 size={14} aria-hidden="true" />{br.name.trim() || "Branch"} hours, every open day
              </button>
            ))}
          </div>
          {p.shifts.length > 0 && (
            <ul className="mt-3 space-y-2">
              {p.shifts.map((r, i) => {
                const err = errors[`${k}.shift.${i}`];
                return (
                  <li key={i} className={`rounded-xl px-2 py-2 ${err ? "bg-error-soft" : "bg-white/55"}`}>
                    <div className={`grid items-center gap-1.5 ${one ? "grid-cols-[1fr_1fr_1fr_36px]" : "grid-cols-[64px_1fr_76px_76px_36px] max-[420px]:grid-cols-[1fr_1fr_36px]"}`}>
                      <Select id={fid(`${k}.shift.${i}`)} value={String(r.weekday)} onChange={(v) => setRow(i, { weekday: Number(v) })}
                        aria-label={`Shift ${i + 1} day`} options={WEEKDAYS.map((d) => ({ value: String(d), label: dayName(d) }))} className="field-sm" error={err} />
                      {!one && (
                        <Select value={r.branch} onChange={(v) => setRow(i, { branch: v })} aria-label={`Shift ${i + 1} branch`} placeholder="Branch"
                          options={mine.map((b) => ({ value: b.key, label: b.name.trim() || "Branch" }))} className="field-sm" />
                      )}
                      <Select value={r.start} onChange={(v) => setRow(i, { start: v })} aria-label={`Shift ${i + 1} starts`} options={times} className="field-sm" />
                      <Select value={r.end} onChange={(v) => setRow(i, { end: v })} aria-label={`Shift ${i + 1} ends`} options={times} className="field-sm" />
                      <button type="button" className="focus-ring grid h-9 w-9 place-items-center rounded-lg text-brown hover:bg-error-soft hover:text-error"
                        aria-label={`Remove shift ${i + 1} (${dayLong(r.weekday)})`} onClick={() => onChange({ shifts: p.shifts.filter((_, j) => j !== i) })}>
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                    {err && <p className="mt-1 px-1 text-[13px] leading-5 text-error">{err}</p>}
                  </li>
                );
              })}
            </ul>
          )}
          <button type="button" className="btn btn-ghost btn-sm focus-ring -ml-2 mt-2" onClick={addRow}><Plus size={15} aria-hidden="true" />Add a shift</button>
          <p className="t-help mt-1">Services they do: every service. You can narrow this later on the Staff page.</p>
        </>
      )}
    </fieldset>
  );
}

const roleHelp = (role) => (role === "general_manager" ? "General managers can always use WhatsApp chats." : undefined);

function PersonCard({ p, open, onToggle, onChange, onRemove, branches, errors }) {
  const k = `person.${p.key}`;
  const bad = Object.keys(errors).some((e) => e.startsWith(`${k}.`));
  const where = p.branchKeys.map((key) => branches.find((b) => b.key === key)?.name.trim()).filter(Boolean).join(", ");
  const summary = [roleLabel(p.role), where, p.role === "stylist" ? `${p.shifts.length} ${p.shifts.length === 1 ? "shift" : "shifts"}` : null].filter(Boolean).join(" · ");
  const branchOptions = branches.map((b) => ({ value: b.key, label: b.name.trim() || "Unnamed branch" }));
  return (
    <div className={`rounded-2xl border bg-white/55 ${bad ? "border-error/60" : "hairline"}`}>
      <button type="button" aria-expanded={open ? "true" : "false"} onClick={onToggle} className="focus-ring flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left">
        <Initials name={p.name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{p.name.trim() || "New person"}</span>
          <span className="t-help block truncate">{summary}</span>
        </span>
        {bad && !open && <span className="rounded-full bg-error-soft px-2 py-0.5 text-[12px] font-medium text-error">Needs a look</span>}
        <ChevronDown size={18} className={`shrink-0 text-brown transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="space-y-4 px-4 pb-4">
          <Field id={fid(`${k}.name`)} label="Name shown in the app" help="Short and unique, for example Priya K or ST6." error={errors[`${k}.name`]}>
            <Input id={fid(`${k}.name`)} value={p.name} onChange={(v) => onChange({ name: v })} maxLength={30} autoComplete="off"
              error={errors[`${k}.name`]} help="Short and unique, for example Priya K or ST6." />
          </Field>
          <Field id={fid(`${k}.role`)} label="Role" help={roleHelp(p.role)}>
            <Select id={fid(`${k}.role`)} value={p.role} options={ROLES} help={roleHelp(p.role)}
              onChange={(v) => onChange({ role: v, chat: CHAT_ROLES.includes(v) ? p.chat : false, shifts: v === "stylist" ? p.shifts : [] })} />
          </Field>
          <Field id={fid(`${k}.email`)} label="Email" help="They sign in with this." error={errors[`${k}.email`]}>
            <Input id={fid(`${k}.email`)} type="email" value={p.email} onChange={(v) => onChange({ email: v })} maxLength={200} autoComplete="off"
              placeholder="name@salon.example" error={errors[`${k}.email`]} help="They sign in with this." />
          </Field>
          <Chips id={fid(`${k}.branches`)} label="Works at" options={branchOptions} value={p.branchKeys} error={errors[`${k}.branches`]}
            onChange={(v) => onChange({ branchKeys: v, shifts: p.shifts.filter((r) => v.includes(r.branch)) })} />
          {CHAT_ROLES.includes(p.role) && (
            <Switch id={fid(`${k}.chat`)} label="Can use WhatsApp chats" help="Read and reply to customers. You can change this later."
              checked={p.chat} onChange={(v) => onChange({ chat: v })} />
          )}
          {p.role === "stylist" && <Shifts p={p} branches={branches} errors={errors} onChange={onChange} />}
          <button type="button" className="btn btn-ghost btn-sm focus-ring -ml-2 text-error" onClick={onRemove}>
            <Trash2 size={15} aria-hidden="true" />Remove {p.name.trim() || "this person"}
          </button>
        </div>
      )}
    </div>
  );
}

export default function TeamForm() {
  const team = useFlow((s) => s.draft.team);
  const branches = useFlow((s) => s.draft.business.branches);
  const branchKeys = useMemo(() => branches.map((b) => b.key), [branches]);
  const [openKey, setOpenKey] = useState(team[0]?.key ?? null);
  const [tried, setTried] = useState(false);
  const [warned, setWarned] = useState(false);
  const errors = useMemo(() => (tried ? checkTeam(team, branchKeys).errors : {}), [team, tried, branchKeys]);

  const set = (fn) => flow.updateDraft((d) => ({ ...d, team: fn(d.team) }));
  const setPerson = (key, patch) => set((t) => t.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const addPerson = (focus = true) => {
    const key = flow.newKey("p");
    set((t) => [...t, emptyPerson(key, branchKeys)]);
    setOpenKey(key);
    if (focus) focusField(`person.${key}.name`);
  };
  // The step never opens empty: a first card is ready to fill in.
  useEffect(() => { if (!flow.get().draft.team.length) addPerson(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const noShifts = stylistsWithoutShifts(team);
  const reveal = (path) => {
    if (path.startsWith("person.")) setOpenKey(path.split(".")[1]);
    focusField(path);
  };
  const onContinue = () => {
    const c = checkTeam(team, branchKeys);
    setTried(true);
    if (!c.ok) return reveal(Object.keys(c.errors)[0]);
    if (noShifts.length && !warned) { setWarned(true); return undefined; }
    return flow.next();
  };
  const warning = warned && noShifts.length > 0;

  return (
    <GlassPanel index={2} errors={tried ? errors : null} onPickError={reveal}
      notice={warning ? `${noShifts.map((p) => p.name.trim() || "A stylist").join(", ")} ${noShifts.length === 1 ? "has" : "have"} no shifts yet, so customers can't book ${noShifts.length === 1 ? "them" : "them"}. Add shifts now, or continue and add them later on the Staff page.` : null}
      footer={<PanelFooter onBack={() => flow.back()} onContinue={onContinue} continueLabel={warning ? "Continue anyway" : "Continue"} />}>
      <div className="space-y-3">
        {team.map((p) => (
          <PersonCard key={p.key} p={p} branches={branches} errors={errors} open={openKey === p.key}
            onToggle={() => setOpenKey(openKey === p.key ? null : p.key)}
            onChange={(patch) => setPerson(p.key, patch)} onRemove={() => set((t) => t.filter((x) => x.key !== p.key))} />
        ))}
      </div>
      <div>
        <button id={fid("team")} type="button" className="btn btn-secondary btn-sm focus-ring mt-1" onClick={() => addPerson()}>
          <UserPlus size={16} aria-hidden="true" />Add a person
        </button>
        {errors.team && <p className="mt-1.5 text-[13px] text-error">{errors.team}</p>}
      </div>
      <p className="t-help">Each person gets a temporary password to sign in, shown once at the end. They choose their own the first time they sign in.</p>
    </GlassPanel>
  );
}
