import { useState } from "react";
import Shell from "../components/Shell.jsx";
import { Users, Scissors, MessageCircle, Plus, Pencil, Trash2, Power, AlertTriangle, UserPlus, Copy, KeyRound } from "lucide-react";
import { useStore } from "../store.jsx";
import { rupees, dayName, stamp } from "../lib/time.js";
import { Avatar, Button, Field, Modal, ErrorNote, inputCls } from "../components/ui.jsx";
import Select from "../components/Select.jsx";
import {
  AUDIENCES, BUFFER_CHOICES, WEEKDAYS, timeChoices, checkServiceForm, serviceChanges, checkStaffForm,
  affectedCount, affectedText, setupErrorMessage,
} from "../lib/setup.js";

// W4 Staff and services.
// Owner (decisions SVC-1, STF-1): adds and edits services, switches them off; edits each person's branches and
// weekly shifts, and can switch a person off. Adding new staff waits for the forced first-sign-in password change.
// Branch manager (decision R-1): staff of their own branch only, everything read only.
export default function Setup() {
  const { db, user, org, myBranches } = useStore();
  const isOwner = user.role === "owner";
  const mine = myBranches.map((b) => b.id);
  const staff = db.users.filter((u) => u.org === user.org && (isOwner || (u.branches !== "all" && u.branches.some((b) => mine.includes(b)))));
  const services = db.services.filter((s) => s.org === user.org);
  const [editService, setEditService] = useState(null); // null | "new" | service
  const [editStaff, setEditStaff] = useState(null);
  const [addPerson, setAddPerson] = useState(false);
  const branchNames = (u) => (u.branches === "all" ? "All branches" : u.branches.length ? u.branches.map((b) => db.branches.find((x) => x.id === b)?.name).filter(Boolean).join(", ") || "Another branch" : "No branch");

  return (
    <Shell title="Staff & services" subtitle={isOwner ? org.name : `${myBranches.map((b) => b.name).join(", ")} branch · only the owner can change staff and services`} showBranch={false}>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card card-pad">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-medium"><Users size={16} /> Staff ({staff.length})</h2>
            {isOwner && <Button variant="primary" icon={UserPlus} size="sm" onClick={() => setAddPerson(true)}>Add person</Button>}
          </div>
          <div className="space-y-2">
            {staff.map((u) => {
              const off = u.active === false;
              return (
                <div key={u.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl px-3 py-3 ${off ? "bg-panel" : "bg-panel"}`}>
                  <span className={off ? "opacity-50" : ""}><Avatar name={u.id} size="sm" /></span>
                  <div className={`min-w-0 flex-1 ${off ? "text-muted" : ""}`}>
                    <div className="text-sm font-medium">{u.id}</div>
                    <div className="label">{u.label}</div>
                  </div>
                  {off ? (
                    <span className="rounded-full bg-neutral-soft px-3 py-1 text-xs text-neutral">Switched off</span>
                  ) : (
                    <span className={`rounded-full px-3 py-1 text-xs ${u.branches !== "all" && !u.branches.length ? "bg-danger-soft text-danger" : "bg-white"}`}>{branchNames(u)}</span>
                  )}
                  {isOwner && u.role !== "owner" && (
                    <Button variant="soft" icon={Pencil} size="sm" onClick={() => setEditStaff(u)} aria-label={`Edit ${u.id}`}>Edit</Button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted">
            {isOwner
              ? "You manage staff at every branch. A new person gets a temporary password from you and must choose their own the first time they sign in."
              : "You can see the staff at your branch. Only the owner can change them."}
          </p>
        </section>

        <section className="card card-pad">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-medium"><Scissors size={16} /> Services</h2>
            {isOwner && <Button variant="primary" icon={Plus} size="sm" onClick={() => setEditService("new")}>Add service</Button>}
          </div>
          <div className="space-y-2">
            {services.map((s) => <ServiceRow key={s.id} s={s} isOwner={isOwner} onEdit={() => setEditService(s)} />)}
            {!services.length && <p className="text-sm text-muted">No services yet.</p>}
          </div>
          {isOwner && <p className="mt-3 text-xs text-muted">A switched-off service can't be booked any more. Past and already booked appointments keep it.</p>}
        </section>
      </div>

      {editService && <ServiceModal service={editService === "new" ? null : editService} services={services} onClose={() => setEditService(null)} />}
      {editStaff && <StaffModal person={editStaff} onClose={() => setEditStaff(null)} />}
      {addPerson && <AddPersonModal onClose={() => setAddPerson(false)}
        onEditShifts={(id) => { setAddPerson(false); const p = db.users.find((u) => u.id === id); if (p) setEditStaff(p); }} />}
    </Shell>
  );
}

/* ---------- Services ---------- */

function ServiceRow({ s, isOwner, onEdit }) {
  const { api } = useStore();
  const [busy, setBusy] = useState(false);
  const off = s.active === false;

  const setOffered = async (active) => {
    if (active === !off || busy) return;
    setBusy(true);
    const r = await api.updateService(s.id, { active });
    setBusy(false);
    api.notify(r.ok ? `${s.name}: ${active ? "offered again" : "switched off, no new bookings"}` : setupErrorMessage(r), r.ok ? "ok" : "error");
  };
  const toggleWhatsApp = async () => {
    const r = await api.toggleService(s.id);
    api.notify(r.ok ? `${s.name}: ${s.whatsapp ? "front desk only" : "bookable on WhatsApp"}` : setupErrorMessage(r), r.ok ? "ok" : "error");
  };

  return (
    <div className={`rounded-2xl px-4 py-3 ${off ? "bg-panel" : "bg-panel"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className={`min-w-0 flex-1 ${off ? "text-muted" : ""}`}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
            {s.name}
            {off && <span className="whitespace-nowrap rounded-full bg-neutral-soft px-2 py-0.5 text-xs font-medium text-neutral">Switched off</span>}
          </div>
          <div className="label">
            {s.minutes} min{s.buffer ? ` + ${s.buffer} min buffer` : ""} · {s.price == null ? "price hidden" : rupees(s.price)}
            {s.audience && s.audience !== "all" ? ` · for ${s.audience}` : ""}
          </div>
        </div>
        <label className={`flex items-center gap-2 text-xs ${isOwner && !off ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
          title={isOwner ? (off ? "Switch the service back on first" : undefined) : "Only the owner can change services (they are shared by every branch)"}>
          <MessageCircle size={14} className="text-muted" /> WhatsApp
          <input type="checkbox" className="peer sr-only" checked={!!s.whatsapp} disabled={!isOwner || off} onChange={toggleWhatsApp} />
          <span className="relative h-5 w-9 rounded-full bg-line-strong transition-colors peer-checked:bg-success-solid peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4" />
        </label>
      </div>
      {isOwner && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {off ? (
            <Button variant="secondary" icon={Power} size="sm" loading={busy} onClick={() => setOffered(true)} aria-label={`Switch ${s.name} back on`}>Switch back on</Button>
          ) : (
            <Button variant="ghost" icon={Power} size="sm" loading={busy} onClick={() => setOffered(false)} aria-label={`Switch ${s.name} off`}>Switch off</Button>
          )}
          <Button variant="soft" icon={Pencil} size="sm" onClick={onEdit} aria-label={`Edit ${s.name}`}>Edit</Button>
        </div>
      )}
    </div>
  );
}

function FieldError({ text }) {
  return text ? <span className="mt-1 block text-xs text-danger">{text}</span> : null;
}

function ServiceModal({ service, services, onClose }) {
  const { api } = useStore();
  const isNew = !service;
  const [form, setForm] = useState({
    name: service?.name ?? "", minutes: String(service?.minutes ?? ""), buffer: service?.buffer ?? 0, price: String(service?.price ?? ""),
    audience: service?.audience ?? "all",
  });
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    setResult(null);
    const c = checkServiceForm(form, services, service?.id ?? null);
    setErrors(c.errors ?? {});
    if (!c.ok) return;
    const body = isNew ? c.body : serviceChanges(service, c.body);
    if (!isNew && !Object.keys(body).length) return onClose();
    setBusy(true);
    const r = isNew ? await api.addService(c.body) : await api.updateService(service.id, body);
    setBusy(false);
    if (!r.ok) return setResult({ ...r, message: setupErrorMessage(r) });
    api.notify(isNew ? `${c.body.name} added` : `${c.body.name} saved`);
    onClose();
  };

  return (
    <Modal title={isNew ? "Add a service" : `Edit ${service.name}`} subtitle="Shared by every branch" onClose={onClose}
      footer={<>
        <Button variant="soft" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={busy}>{busy ? "Saving…" : isNew ? "Add service" : "Save"}</Button>
      </>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Name">
            <input className={inputCls} value={form.name} maxLength={80} onChange={(e) => set("name")(e.target.value)} placeholder="For example: Beard trim" autoFocus />
            <FieldError text={errors.name} />
          </Field>
        </div>
        <Field label="Minutes" hint="How long the customer is in the chair">
          <input className={inputCls} inputMode="numeric" value={form.minutes} onChange={(e) => set("minutes")(e.target.value.replace(/[^\d]/g, ""))} placeholder="45" />
          <FieldError text={errors.minutes} />
        </Field>
        <Field label="Buffer after" hint="Clean-up time before the next booking">
          <Select value={Number(form.buffer)} onChange={set("buffer")} aria-label="Buffer after"
            options={BUFFER_CHOICES.map((m) => ({ value: m, label: m ? `${m} min` : "None" }))} />
          <FieldError text={errors.buffer} />
        </Field>
        <Field label="Price (₹)" hint="Shown at booking; not money collected">
          <input className={inputCls} inputMode="numeric" value={form.price} onChange={(e) => set("price")(e.target.value.replace(/[^\d]/g, ""))} placeholder="400" />
          <FieldError text={errors.price} />
        </Field>
        <Field label="For" hint="WhatsApp shows it to customers who chose this list">
          <Select value={form.audience} onChange={set("audience")} aria-label="For" options={AUDIENCES} />
          <FieldError text={errors.audience} />
        </Field>
      </div>
      {!isNew && <p className="mt-3 text-xs text-muted">Changes apply to new bookings. Appointments already booked keep their time.</p>}
      <ErrorNote result={result} />
    </Modal>
  );
}

/* ---------- Staff ---------- */

const ROLE_CHOICES = [
  { value: "stylist", label: "Stylist" },
  { value: "receptionist", label: "Receptionist" },
  { value: "branch_manager", label: "Branch manager" },
];
const ADD_ERRORS = {
  STAFF_NAME_TAKEN: "Someone already has this name. Choose another one (for example ST6 or Priya K).",
  EMAIL_TAKEN: "That email is already used by another account.",
};

// STF-2: the owner adds a person. The server makes a temporary password and shows it ONCE (here); the person must
// choose their own at the first sign-in (architecture M10). Stylists get their weekly shifts next, with Edit.
function AddPersonModal({ onClose, onEditShifts }) {
  const { db, api, user } = useStore();
  const branches = db.branches.filter((b) => b.org === user.org);
  const [form, setForm] = useState({ name: "", role: "stylist", email: "", branchIds: [] });
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [created, setCreated] = useState(null); // { id, name, temporary_password, role, email }
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleBranch = (id) => setForm((f) => ({ ...f, branchIds: f.branchIds.includes(id) ? f.branchIds.filter((x) => x !== id) : [...f.branchIds, id] }));

  const save = async () => {
    setResult(null);
    const name = form.name.trim(), email = form.email.trim().toLowerCase();
    const e = {};
    if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{1,29}$/.test(name)) e.name = "2–30 characters: letters, digits, spaces, dots or hyphens.";
    else if (db.users.some((u) => u.id.toLowerCase() === name.toLowerCase())) e.name = ADD_ERRORS.STAFF_NAME_TAKEN;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Enter their email address.";
    if (!form.branchIds.length) e.branches = "Pick at least one branch.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const r = await api.addStaff({ name, role: form.role, email, branch_ids: form.branchIds });
    setBusy(false);
    if (!r.ok) return setResult({ ...r, message: ADD_ERRORS[r.code] ?? setupErrorMessage(r) });
    setCreated({ ...r.data, role: form.role, email });
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(created.temporary_password); setCopied(true); } catch { setCopied(false); }
  };

  if (created) {
    const isStylist = created.role === "stylist";
    return (
      <Modal title={`${created.name} added`} subtitle="Give them these sign-in details" onClose={onClose}
        footer={<>
          {isStylist && <Button variant="soft" className="mr-auto" onClick={() => onEditShifts(created.id)}>Add {created.name}'s shifts</Button>}
          <Button onClick={onClose}>Done</Button>
        </>}>
        <div className="space-y-3 text-sm">
          <p>Email: <span className="font-medium">{created.email}</span></p>
          <div className="rounded-2xl bg-panel px-4 py-3">
            <div className="label mb-1 flex items-center gap-2"><KeyRound size={14} /> Temporary password</div>
            <div className="flex flex-wrap items-center gap-3">
              <code className="select-all text-lg font-medium tracking-wider">{created.temporary_password}</code>
              <Button variant="soft" size="sm" icon={Copy} onClick={copy}>{copied ? "Copied" : "Copy"}</Button>
            </div>
          </div>
          <p role="status" className="flex gap-2 rounded-2xl bg-warning-soft px-4 py-3 text-warning">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            This password is shown only now. Give it to {created.name} in person or by message. The first time they sign in,
            they must choose their own password, so you won't know it.
          </p>
          {isStylist && <p className="text-xs text-muted">{created.name} can't be booked until they have shifts. Use "Add {created.name}'s shifts" or Edit later.</p>}
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Add a person" subtitle="They sign in with a temporary password, then choose their own" onClose={onClose}
      footer={<>
        <Button variant="soft" onClick={onClose}>Cancel</Button>
        <Button icon={UserPlus} onClick={save} disabled={busy}>{busy ? "Adding…" : "Add person"}</Button>
      </>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name shown in the app" hint="Short and unique, e.g. ST6 or Priya K">
          <input className={inputCls} value={form.name} maxLength={30} onChange={(e) => set("name")(e.target.value)} autoFocus />
          <FieldError text={errors.name} />
        </Field>
        <Field label="Role">
          <Select value={form.role} onChange={set("role")} aria-label="Role" options={ROLE_CHOICES} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Email" hint="They sign in with this">
            <input type="email" className={inputCls} value={form.email} maxLength={200} onChange={(e) => set("email")(e.target.value)} placeholder="name@salon.example" />
            <FieldError text={errors.email} />
          </Field>
        </div>
      </div>
      <fieldset className="mt-4">
        <legend className="label mb-2 font-medium">Branches</legend>
        <div className="flex flex-wrap gap-2">
          {branches.map((b) => {
            const on = form.branchIds.includes(b.id);
            return (
              <button key={b.id} type="button" aria-pressed={on} onClick={() => toggleBranch(b.id)}
                className={`focus-ring rounded-lg px-3 py-2 text-xs font-medium ring-1 transition ${on ? "bg-accent text-white ring-accent" : "bg-white text-ink ring-line hover:bg-panel"}`}>
                {b.name}
              </button>
            );
          })}
        </div>
        <FieldError text={errors.branches} />
      </fieldset>
      <ErrorNote result={result} />
    </Modal>
  );
}

function StaffModal({ person, onClose }) {
  const { db, api, t, nowStamp } = useStore();
  const isStylist = person.role === "stylist";
  const off = person.active === false;
  const branches = db.branches.filter((b) => b.org === person.org);
  const [branchIds, setBranchIds] = useState(person.branches === "all" ? [] : [...person.branches]);
  const [rows, setRows] = useState(() =>
    db.shifts.filter((s) => s.stylist === person.id)
      .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
      .map((s) => ({ weekday: s.day, branch: s.branch, start: s.start, end: s.end })));
  const [check, setCheck] = useState(null);
  const [result, setResult] = useState(null);
  const [done, setDone] = useState(null); // text after saving
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  // Booked appointments still to come: these stay and show in Needs action if the person is switched off.
  const upcoming = db.appointments.filter((a) => a.stylist === person.id && a.state === "booked" && stamp(a.date, a.start) >= nowStamp).length;
  const times = timeChoices(rows.flatMap((r) => [r.start, r.end])).map((v) => ({ value: v, label: t(v) }));
  const branchName = (id) => db.branches.find((b) => b.id === id)?.name ?? id;

  const toggleBranch = (id) => setBranchIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const setRow = (i, k, v) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const addRow = () => setRows((rs) => {
    const last = rs[rs.length - 1];
    return [...rs, { weekday: last ? Math.min(7, last.weekday + 1) : 1, branch: last?.branch ?? branchIds[0] ?? "", start: last?.start ?? "10:00", end: last?.end ?? "19:00" }];
  });

  const save = async () => {
    setResult(null); setDone(null);
    const c = checkStaffForm({ branchIds, rows, withShifts: isStylist });
    setCheck(c);
    if (!c.ok) return;
    setBusy(true);
    const r = await api.updateStaff(person.editId ?? person.id, c.body);
    setBusy(false);
    if (!r.ok) return setResult({ ...r, message: setupErrorMessage(r) });
    api.notify(`${person.id} saved`);
    setDone(`Saved. ${isStylist ? affectedText(affectedCount(r.data)) : ""}`.trim());
  };

  const setActive = async (active) => {
    setResult(null); setDone(null);
    setBusy(true);
    const r = await api.updateStaff(person.editId ?? person.id, { active });
    setBusy(false);
    setConfirmOff(false);
    if (!r.ok) return setResult({ ...r, message: setupErrorMessage(r) });
    api.notify(active ? `${person.id} switched back on` : `${person.id} switched off`);
    if (active) return onClose();
    // The server's count is about shifts; for a switch-off, all their upcoming bookings need a new stylist.
    setDone(`${person.id} is switched off. ${isStylist ? (upcoming ? `${upcoming} booked appointment${upcoming === 1 ? " now shows" : "s now show"} in Needs action, ready to move to someone else.` : "They have no upcoming booked appointments.") : ""}`.trim());
  };

  if (done) {
    return (
      <Modal title={`${person.id}`} onClose={onClose} footer={<Button onClick={onClose}>Done</Button>}>
        <p role="status" className="rounded-2xl bg-success-soft px-4 py-3 text-sm text-success">{done}</p>
      </Modal>
    );
  }

  if (confirmOff) {
    return (
      <Modal title={`Switch off ${person.id}?`} onClose={() => { setResult(null); setConfirmOff(false); }}
        footer={<>
          <Button variant="soft" onClick={() => { setResult(null); setConfirmOff(false); }}>Keep {person.id} on</Button>
          <Button variant="danger" icon={Power} onClick={() => setActive(false)} disabled={busy}>{busy ? "Switching off…" : "Switch off"}</Button>
        </>}>
        <div className="flex gap-3 rounded-2xl bg-warning-soft px-4 py-3 text-sm text-warning">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <ul className="list-disc space-y-1 pl-4">
            <li>{person.id} can't sign in any more, from this moment.</li>
            {isStylist && <li>New bookings can't be made with {person.id}.</li>}
            {isStylist && (
              <li>{upcoming ? `Their ${upcoming} booked appointment${upcoming === 1 ? " stays" : "s stay"} and show${upcoming === 1 ? "s" : ""} in Needs action, so the desk can move ${upcoming === 1 ? "it" : "them"} to someone else.` : "They have no booked appointments right now."}</li>
            )}
            <li>Nothing is deleted. You can switch {person.id} back on later.</li>
          </ul>
        </div>
        <ErrorNote result={result} />
      </Modal>
    );
  }

  return (
    <Modal title={`Edit ${person.id}`} subtitle={`${person.label}${off ? " · switched off" : ""}`} onClose={onClose} wide={isStylist}
      footer={<>
        {off
          ? <Button variant="soft" icon={Power} className="mr-auto" onClick={() => setActive(true)} disabled={busy}>Switch back on</Button>
          : <Button variant="danger" icon={Power} className="mr-auto" onClick={() => { setResult(null); setConfirmOff(true); }}>Switch off this person</Button>}
        <Button variant="soft" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
      </>}>
      <fieldset>
        <legend className="label mb-2 font-medium">Branches</legend>
        <div className="flex flex-wrap gap-2">
          {branches.map((b) => {
            const on = branchIds.includes(b.id);
            return (
              <button key={b.id} type="button" aria-pressed={on} onClick={() => toggleBranch(b.id)}
                className={`focus-ring rounded-lg px-3 py-2 text-xs font-medium ring-1 transition ${on ? "bg-accent text-white ring-accent" : "bg-white text-ink ring-line hover:bg-panel"}`}>
                {b.name}
              </button>
            );
          })}
        </div>
      </fieldset>

      {isStylist && (
        <fieldset className="mt-5">
          <legend className="label mb-2 font-medium">Weekly shifts</legend>
          {rows.length > 0 && (
            <div className="hidden grid-cols-[1fr_1.3fr_1fr_1fr_2.25rem] gap-2 px-1 pb-1 text-xs text-muted sm:grid" aria-hidden="true">
              <span>Day</span><span>Branch</span><span>Start</span><span>End</span><span />
            </div>
          )}
          <ul className="space-y-2">
            {rows.map((r, i) => {
              const err = check?.rowErrors?.[i];
              return (
                <li key={i} className={`rounded-2xl p-2 sm:p-1 ${err ? "bg-danger-soft" : "sm:bg-transparent bg-panel"}`}>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1.3fr_1fr_1fr_2.25rem]">
                    <Select value={r.weekday} onChange={(v) => setRow(i, "weekday", v)} aria-label={`Shift ${i + 1} day`}
                      options={WEEKDAYS.map((d) => ({ value: d, label: dayName(d) }))} />
                    <Select value={r.branch} onChange={(v) => setRow(i, "branch", v)} aria-label={`Shift ${i + 1} branch`} placeholder="Branch"
                      options={branches.map((b) => ({ value: b.id, label: b.name, disabled: !branchIds.includes(b.id) }))} />
                    <Select value={r.start} onChange={(v) => setRow(i, "start", v)} aria-label={`Shift ${i + 1} start`} options={times} />
                    <Select value={r.end} onChange={(v) => setRow(i, "end", v)} aria-label={`Shift ${i + 1} end`} options={times} />
                    <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label={`Remove shift ${i + 1} (${dayName(r.weekday)} ${branchName(r.branch)})`}
                      className="focus-ring col-span-2 flex h-10 items-center justify-center gap-2 rounded-2xl text-xs text-muted hover:bg-danger-soft hover:text-danger sm:col-span-1 sm:w-9">
                      <Trash2 size={16} /><span className="sm:hidden">Remove this shift</span>
                    </button>
                  </div>
                  {err && <p className="px-1 pt-1 text-xs text-danger">{err}</p>}
                </li>
              );
            })}
          </ul>
          {!rows.length && <p className="text-sm text-muted">No shifts. {person.id} can't be booked until they have at least one.</p>}
          <Button variant="soft" icon={Plus} size="sm" className="mt-2" onClick={addRow} disabled={!branchIds.length}>Add shift</Button>
          <p className="mt-2 text-xs text-muted">Saving replaces all of {person.id}'s shifts. Booked appointments that end up outside the new hours stay and show in Needs action.</p>
        </fieldset>
      )}

      {check && !check.ok && <ErrorNote result={{ ok: false, message: check.message }} />}
      <ErrorNote result={result} />
    </Modal>
  );
}
