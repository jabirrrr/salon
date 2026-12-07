import { useState } from "react";
import Shell from "../components/Shell.jsx";
import { Users, Scissors, MessageCircle, Plus, Pencil, Trash2, Power, AlertTriangle, UserPlus, Copy, KeyRound, Wand2 } from "lucide-react";
import { useStore } from "../store.jsx";
import { rupees, dayName, stamp } from "../lib/time.js";
import { Avatar, Button, Field, Modal, ErrorNote, inputCls } from "../components/ui.jsx";
import Select from "../components/Select.jsx";
import {
  AUDIENCES, groupByAudience, BUFFER_CHOICES, WEEKDAYS, timeChoices, checkServiceForm, serviceChanges, checkStaffForm,
  affectedCount, affectedText, setupErrorMessage, serviceIdsChange, suggestShifts,
  categoriesOf, byCategory, includesText, NO_CATEGORY, CATEGORY_ORDER, SERVICE_LIMITS,
} from "../lib/setup.js";

// W4 Services (2026-12-04: the people moved to the Staff page, pages/Staff.jsx, which reuses AddPersonModal,
// StaffModal and ChatAccessButton from this file).
// Owner (decision SVC-1): adds and edits services and switches them off. General manager and branch manager (BM-2,
// 018): the same for their own branches' services, and switch salon-wide services on or off at their branches.
// The server checks every one of these again.
export default function Setup() {
  const { db, user, org, myBranches } = useStore();
  const isOwner = user.role === "owner";
  const isManager = ["manager", "gm"].includes(user.role);
  const canManage = isOwner || isManager;
  const mine = myBranches.map((b) => b.id);
  // a manager sees salon-wide services and their own branch's ones (not other branches' own services)
  const all = db.services.filter((s) => s.org === user.org && (isOwner || !s.branch || mine.includes(s.branch)));
  const [editService, setEditService] = useState(null); // null | "new" | service
  // 020: a long menu (the sample list has 70 services) is easier with a category filter
  const cats = categoriesOf(all);
  const [cat, setCat] = useState("");
  const services = byCategory(cat ? all.filter((s) => (s.category || NO_CATEGORY) === cat) : all);

  return (
    <Shell title="Services" subtitle={isOwner ? org.name : `${myBranches.map((b) => b.name).join(", ")}${isManager ? " · you manage their services" : ""}`} showBranch={false}>
      <section className="card card-pad">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-medium"><Scissors size={16} /> Services</h2>
          {canManage && <Button variant="primary" icon={Plus} onClick={() => setEditService("new")}>Add service</Button>}
        </div>
        {cats.length > 1 && (
          <div className="mb-4 w-full sm:w-72">
            <Select value={cat} onChange={setCat} aria-label="Category"
              options={[{ value: "", label: `All categories · ${all.length}` }, ...cats.map((c) => ({ value: c.category, label: `${c.category} · ${c.count}` }))]} />
          </div>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          {groupByAudience(services).map((g) => (
            <div key={g.value}>
              <h3 className="label mb-2 font-medium">{g.value === "all" ? "Everyone" : `For ${g.label.toLowerCase()}`} <span className="text-muted">· {g.services.length}</span></h3>
              <div className="space-y-2">
                {g.services.map((s) => <ServiceRow key={s.id} s={s} mine={mine} onEdit={() => setEditService(s)} />)}
              </div>
            </div>
          ))}
          {!services.length && <p className="text-sm text-muted">No services yet.</p>}
        </div>
        {canManage && (
          <p className="mt-3 text-xs text-muted">
            A switched-off service can't be booked any more. Past and already booked appointments keep it.
            {isManager && " Services shared by every branch keep the owner's name and price; you choose whether your branches offer them."}
          </p>
        )}
      </section>

      {editService && <ServiceModal service={editService === "new" ? null : editService} services={db.services.filter((s) => s.org === user.org)}
        branchChoices={isOwner ? db.branches.filter((b) => b.org === user.org) : myBranches} isOwner={isOwner} onClose={() => setEditService(null)} />}
    </Shell>
  );
}

/* ---------- WhatsApp chats access (owner, per person; migration 017) ---------- */

export const CHAT_ROLES = ["manager", "receptionist"];   // the owner and General managers always have it; stylists never
/** Who sees the WhatsApp switch: the owner; a General manager too (the server refuses people shared with other branches). */
export const canSwitchChats = (user) => ["owner", "gm"].includes(user.role);
export function ChatAccessButton({ person, className = "" }) {
  const { api } = useStore();
  const [busy, setBusy] = useState(false);
  const on = person.chatAccess === true;
  const flip = async () => {
    if (busy) return;
    setBusy(true);
    const r = await api.setChatAccess(person.editId, !on);
    setBusy(false);
    api.notify(r.ok ? (on ? `${person.id} can no longer use WhatsApp chats` : `${person.id} can now use WhatsApp chats`) : setupErrorMessage(r), r.ok ? "ok" : "error");
  };
  return (
    <button type="button" onClick={flip} disabled={busy} aria-pressed={on}
      aria-label={`WhatsApp chats for ${person.id}: ${on ? "on" : "off"}`}
      title={on ? "Can read and reply to WhatsApp chats. Tap to switch off." : "Can't use WhatsApp chats. Tap to switch on."}
      className={`focus-ring touch-hit inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors disabled:opacity-50 ${on
        ? "bg-success-solid text-white hover:opacity-90"
        : "bg-surface text-muted ring-1 ring-inset ring-line hover:bg-panel hover:text-ink"} ${className}`}>
      <MessageCircle size={14} aria-hidden="true" /> WhatsApp: {on ? "on" : "off"}
    </button>
  );
}

/* ---------- Services ---------- */

function Switch({ checked, disabled, onChange, label, title }) {
  return (
    // 44px tall on phones (the whole label is the tap target); touch screens get the wider tap area too
    <label className={`touch-hit flex min-h-11 items-center gap-2 text-xs md:min-h-0 ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`} title={title}>
      {label}
      <input type="checkbox" className="peer sr-only" checked={!!checked} disabled={disabled} onChange={onChange} />
      <span className="relative h-5 w-9 shrink-0 rounded-full bg-line-strong transition-colors peer-checked:bg-success-solid peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4" />
    </label>
  );
}

function ServiceRow({ s, mine, onEdit }) {
  const { api, db, user } = useStore();
  const [busy, setBusy] = useState(false);
  const off = s.active === false;
  const isOwner = user.role === "owner";
  // BM-2: the owner runs every service; a manager runs their own branch's services (salon-wide ones: per branch only)
  const inCharge = isOwner || (["manager", "gm"].includes(user.role) && !!s.branch && mine.includes(s.branch));
  const branchName = (id) => db.branches.find((b) => b.id === id)?.name ?? id;
  const offAt = (db.servicesOff ?? []).filter((x) => x.service === s.id).map((x) => x.branch);
  const perBranch = !s.branch && ["manager", "gm"].includes(user.role) ? mine : [];   // the switches a manager gets for salon-wide services
  const setHere = async (branchId, offered) => {
    const r = await api.setServiceOffered(branchId, s.id, offered);
    api.notify(r.ok ? `${s.name}: ${offered ? "offered" : "not offered"} at ${branchName(branchId)}` : setupErrorMessage(r), r.ok ? "ok" : "error");
  };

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
            {s.category && <span className="whitespace-nowrap rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">{s.category}</span>}
            {off && <span className="whitespace-nowrap rounded-full bg-neutral-soft px-2 py-0.5 text-xs font-medium text-neutral">Switched off</span>}
          </div>
          <div className="label">
            {s.minutes} min{s.buffer ? ` + ${s.buffer} min buffer` : ""} · {s.price == null ? "price hidden" : rupees(s.price)}
            {s.branch ? ` · only at ${branchName(s.branch)}` : ""}
            {isOwner && offAt.length ? ` · not offered at ${offAt.map(branchName).join(", ")}` : ""}
          </div>
          {/* 020: what a combo includes (from its links), else the short description */}
          {includesText(s, db.services)
            ? <p className="mt-1 text-xs text-muted"><span className="font-medium text-ink">Includes:</span> {includesText(s, db.services)}</p>
            : s.description && <p className="mt-1 text-xs text-muted">{s.description}</p>}
        </div>
        <Switch label={<><MessageCircle size={14} className="text-muted" /> WhatsApp</>} checked={s.whatsapp} disabled={!inCharge || off} onChange={toggleWhatsApp}
          title={inCharge ? (off ? "Switch the service back on first" : undefined) : "Shared by every branch: only the owner changes this"} />
      </div>
      {perBranch.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3">
          {off
            ? <span className="text-xs text-muted">Switched off by the owner for every branch.</span>
            : perBranch.map((b) => (
              <Switch key={b} label={`Offered at ${branchName(b)}`} checked={!offAt.includes(b)} onChange={() => setHere(b, offAt.includes(b))} />
            ))}
        </div>
      )}
      {isOwner && offAt.length > 0 && !off && (
        <div className="mt-2 flex flex-wrap gap-2">
          {offAt.map((b) => (
            <Button key={b} variant="soft" size="sm" onClick={() => setHere(b, true)} aria-label={`Offer ${s.name} again at ${branchName(b)}`}>Offer again at {branchName(b)}</Button>
          ))}
        </div>
      )}
      {inCharge && (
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

function ServiceModal({ service, services, branchChoices, isOwner, onClose }) {
  const { api, db } = useStore();
  const isNew = !service;
  const [form, setForm] = useState({
    name: service?.name ?? "", minutes: String(service?.minutes ?? ""), buffer: service?.buffer ?? 0, price: String(service?.price ?? ""),
    audience: service ? service.audience ?? "all" : "",   // a new service must say who it's for
    category: service?.category ?? "", description: service?.description ?? "",   // 020, optional
    // BM-2: where a NEW service is offered. Owner: every branch (""), or one branch. Manager: one of their branches.
    where: isOwner ? "" : branchChoices[0]?.id ?? "",
  });
  const whereOptions = [...(isOwner ? [{ value: "", label: "Every branch" }] : []), ...branchChoices.map((b) => ({ value: b.id, label: `Only ${b.name}` }))];
  const subtitle = service?.branch ? `Only at ${db.branches.find((b) => b.id === service.branch)?.name ?? service.branch}`
    : isNew ? "Choose where it is offered" : "Shared by every branch";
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
    const r = isNew ? await api.addService({ ...c.body, branch_id: form.where || null }) : await api.updateService(service.id, body);
    setBusy(false);
    if (!r.ok) return setResult({ ...r, message: setupErrorMessage(r) });
    api.notify(isNew ? `${c.body.name} added` : `${c.body.name} saved`);
    onClose();
  };

  return (
    <Modal title={isNew ? "Add a service" : `Edit ${service.name}`} subtitle={subtitle} onClose={onClose}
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
        <Field label="For" hint="Men's and women's services are listed apart, at the desk and on WhatsApp">
          <Select value={form.audience} onChange={set("audience")} aria-label="For" placeholder="Choose…" options={AUDIENCES} />
          <FieldError text={errors.audience} />
        </Field>
        <Field label="Category (optional)" hint="Groups the Services page, for example Haircuts or Combos">
          <input className={inputCls} value={form.category} maxLength={SERVICE_LIMITS.categoryMax} list="service-categories"
            onChange={(e) => set("category")(e.target.value)} placeholder="For example: Haircuts" />
          <datalist id="service-categories">
            {[...new Set([...CATEGORY_ORDER, ...services.map((s) => s.category).filter(Boolean)])].map((c) => <option key={c} value={c} />)}
          </datalist>
          <FieldError text={errors.category} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Short description (optional)" hint="One line the desk sees on the Services page">
            <textarea className={`${inputCls} min-h-16`} value={form.description} maxLength={SERVICE_LIMITS.descriptionMax} rows={2}
              onChange={(e) => set("description")(e.target.value)} placeholder="For example: Scissor and clipper cut with a neat finish." />
            <FieldError text={errors.description} />
          </Field>
        </div>
        {isNew && (
          <div className="sm:col-span-2">
            <Field label="Offered at" hint={isOwner ? "Every branch, or one branch only" : "Your branch only; services for every branch are the owner's"}>
              <Select value={form.where} onChange={set("where")} aria-label="Offered at" options={whereOptions} />
            </Field>
          </div>
        )}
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
  { value: "general_manager", label: "General manager" },   // 018: owner only
];
/** 018: the owner adds anyone; a General manager adds branch managers, receptionists and stylists; a branch manager the last two. */
const rolesFor = (role) => ROLE_CHOICES.filter((r) => role === "owner" || (role === "gm" ? r.value !== "general_manager"
  : !["branch_manager", "general_manager"].includes(r.value)));
const ADD_ERRORS = {
  STAFF_NAME_TAKEN: "Someone already has this name. Choose another one (for example ST6 or Priya K).",
  EMAIL_TAKEN: "That email is already used by another account.",
};

// STF-2: the owner adds a person. The server makes a temporary password and shows it ONCE (here); the person must
// choose their own at the first sign-in (architecture M10). Stylists get their weekly shifts next, with Edit.
export function AddPersonModal({ onClose, onEditShifts }) {
  const { db, api, user, myBranches } = useStore();
  const isManager = ["manager", "gm"].includes(user.role);
  // BM-2: a manager adds stylists and receptionists to their own branch(es) only
  const branches = isManager ? myBranches : db.branches.filter((b) => b.org === user.org);
  const roles = rolesFor(user.role);
  const [form, setForm] = useState({ name: "", role: "stylist", email: "", chat: false, branchIds: branches.length === 1 ? [branches[0].id] : [] });
  // the owner (and a GM, 018) decides WhatsApp chats; new people start off; a General manager always has it
  const chatChoice = canSwitchChats(user) && ["receptionist", "branch_manager"].includes(form.role);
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
    const r = await api.addStaff({ name, role: form.role, email, branch_ids: form.branchIds, ...(chatChoice ? { chat_access: form.chat } : {}) });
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
          <Select value={form.role} onChange={set("role")} aria-label="Role" options={roles} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Email" hint="They sign in with this">
            <input type="email" className={inputCls} value={form.email} maxLength={200} onChange={(e) => set("email")(e.target.value)} placeholder="name@salon.example" />
            <FieldError text={errors.email} />
          </Field>
        </div>
      </div>
      <fieldset className="mt-4">
        {/* the same label style as the fields above (13px / 500 / navy) */}
        <legend className="t-label mb-2 block">Branches</legend>
        <div className="flex flex-wrap gap-2">
          {branches.map((b) => {
            const on = form.branchIds.includes(b.id);
            return (
              <button key={b.id} type="button" aria-pressed={on} onClick={() => toggleBranch(b.id)}
                className={`focus-ring touch-hit min-h-11 rounded-lg px-3 py-2 text-xs font-medium ring-1 transition md:min-h-0 ${on ? "bg-accent text-white ring-accent shadow-btn" : "bg-white text-ink ring-line hover:bg-panel"}`}>
                {b.name}
              </button>
            );
          })}
        </div>
        <FieldError text={errors.branches} />
      </fieldset>
      {chatChoice && (
        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-2 text-sm md:min-h-0">
          <input type="checkbox" className="h-4 w-4 accent-[var(--color-accent)]" checked={form.chat} onChange={(e) => set("chat")(e.target.checked)} />
          Can use WhatsApp chats <span className="text-xs text-muted">(read and reply to customers; you can change it later)</span>
        </label>
      )}
      <ErrorNote result={result} />
    </Modal>
  );
}

export function StaffModal({ person, onClose }) {
  const { db, api, t, nowStamp, user, myBranches } = useStore();
  const isStylist = person.role === "stylist";
  const off = person.active === false;
  const branches = db.branches.filter((b) => b.org === person.org);
  // BM-2: a manager changes only their own branches' part; another branch's access and shifts stay as they are
  const isManager = ["manager", "gm"].includes(user.role);
  const mine = myBranches.map((b) => b.id);
  const own = (id) => !isManager || mine.includes(id);
  const shared = isManager && person.branches !== "all" && person.branches.some((b) => !mine.includes(b));
  const [branchIds, setBranchIds] = useState(person.branches === "all" ? [] : [...person.branches]);
  const allShifts = db.shifts.filter((s) => s.stylist === person.id)
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
    .map((s) => ({ weekday: s.day, branch: s.branch, start: s.start, end: s.end }));
  const fixedRows = allShifts.filter((r) => !own(r.branch));   // shown, sent back unchanged
  const [rows, setRows] = useState(() => allShifts.filter((r) => own(r.branch)));
  // SWAP-1 "Services they do": no list = every service
  const services = db.services.filter((s) => s.org === person.org && s.active !== false);
  const before = (db.staffServices ?? []).filter((x) => x.stylist === person.id).map((x) => x.service);
  const [allServices, setAllServices] = useState(before.length === 0);
  const [picked, setPicked] = useState(before);
  const canSetServices = isStylist && !shared;
  const [check, setCheck] = useState(null);
  const [result, setResult] = useState(null);
  const [done, setDone] = useState(null); // text after saving
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  // Booked appointments still to come: these stay and show in Needs action if the person is switched off.
  const upcoming = db.appointments.filter((a) => a.stylist === person.id && a.state === "booked" && stamp(a.date, a.start) >= nowStamp).length;
  const times = timeChoices(rows.flatMap((r) => [r.start, r.end])).map((v) => ({ value: v, label: t(v) }));
  const branchName = (id) => db.branches.find((b) => b.id === id)?.name ?? "Another branch";   // a manager sees only their own

  // One-click shift suggestions: fill the editable rows (nothing is saved until Save). Other branches' rows stay as they are.
  const quickBranches = branches.filter((b) => branchIds.includes(b.id) && own(b.id));
  const branchOf = (r) => quickBranches.find((b) => b.id === r.branch) ?? quickBranches[0];
  const quickFill = (kind, b) => {
    if (!b) return;
    setRows(suggestShifts(kind, b, [...rows, ...fixedRows]).filter((r) => own(r.branch)));
    setCheck(null); setResult(null);
  };
  const toggleBranch = (id) => { if (own(id)) setBranchIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])); };
  const setRow = (i, k, v) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const addRow = () => setRows((rs) => {
    const last = rs[rs.length - 1];
    return [...rs, { weekday: last ? Math.min(7, last.weekday + 1) : 1, branch: last?.branch ?? branchIds.find(own) ?? "", start: last?.start ?? "10:00", end: last?.end ?? "19:00" }];
  });

  const save = async () => {
    setResult(null); setDone(null);
    // the other branches' shifts go last, so the row numbers of the editable ones stay the same for the error marks
    const c = checkStaffForm({ branchIds, rows: [...rows, ...fixedRows], withShifts: isStylist });
    setCheck(c);
    if (!c.ok) return;
    if (canSetServices && !allServices && !picked.length) return setCheck({ ok: false, message: "Tick at least one service, or choose Every service." });
    const ids = canSetServices ? serviceIdsChange(before, { all: allServices, picked }) : undefined;
    const body = ids === undefined ? c.body : { ...c.body, service_ids: ids };
    setBusy(true);
    const r = await api.updateStaff(person.editId ?? person.id, body);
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
        {/* phones: the switch has a row of its own above Cancel and Save, so those two always share one row */}
        {shared
          ? <span className="mr-auto" />   // BM-2: switching off someone who also works elsewhere is the owner's
          : (
            <div className="flex basis-full sm:mr-auto sm:basis-auto">
              {off
                ? <Button variant="soft" icon={Power} onClick={() => setActive(true)} disabled={busy}>Switch back on</Button>
                : <Button variant="danger" icon={Power} onClick={() => { setResult(null); setConfirmOff(true); }}>Switch off this person</Button>}
            </div>
          )}
        <Button variant="soft" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
      </>}>
      <fieldset>
        <legend className="label mb-2 font-medium">Branches</legend>
        <div className="flex flex-wrap gap-2">
          {branches.map((b) => {
            const on = branchIds.includes(b.id);
            const locked = !own(b.id);
            return (
              <button key={b.id} type="button" aria-pressed={on} onClick={() => toggleBranch(b.id)} disabled={locked}
                title={locked ? "Another branch: only the owner changes this" : undefined}
                className={`focus-ring touch-hit min-h-11 rounded-lg px-3 py-2 text-xs font-medium ring-1 transition md:min-h-0 disabled:cursor-not-allowed disabled:opacity-60 ${on ? "bg-accent text-white ring-accent shadow-btn" : "bg-white text-ink ring-line hover:bg-panel"}`}>
                {b.name}
              </button>
            );
          })}
        </div>
        {shared && <p className="mt-2 text-xs text-muted">{person.id} also works at another branch. You change only your branch's part; the owner handles the rest.</p>}
      </fieldset>

      {isStylist && (
        <fieldset className="mt-5">
          <legend className="label mb-2 font-medium">Weekly shifts</legend>
          {quickBranches.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Quick fill">
              <span className="flex items-center gap-1 text-xs text-muted"><Wand2 size={14} aria-hidden="true" /> Quick fill:</span>
              {quickBranches.map((b) => (
                <Button key={b.id} variant="soft" size="sm" onClick={() => quickFill("branchHours", b)}
                  title={`One shift per day ${b.name} is open, from opening to closing time`}>{b.name} hours, every open day</Button>
              ))}
              {rows.length > 0 && (
                <Button variant="soft" size="sm" onClick={() => quickFill("sameTime", branchOf(rows[0]))}
                  title={`${t(rows[0].start)}–${t(rows[0].end)} on every day ${branchName(rows[0].branch)} is open`}>Same time every open day</Button>
              )}
              {rows.length > 0 && (
                <Button variant="soft" size="sm" onClick={() => quickFill("missingDays", branchOf(rows[rows.length - 1]))}
                  title="Adds the open days that have no shift yet, with the last row's times">Add missing days</Button>
              )}
            </div>
          )}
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
                      options={branches.map((b) => ({ value: b.id, label: b.name, disabled: !branchIds.includes(b.id) || !own(b.id) }))} />
                    <Select value={r.start} onChange={(v) => setRow(i, "start", v)} aria-label={`Shift ${i + 1} start`} options={times} />
                    <Select value={r.end} onChange={(v) => setRow(i, "end", v)} aria-label={`Shift ${i + 1} end`} options={times} />
                    <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label={`Remove shift ${i + 1} (${dayName(r.weekday)} ${branchName(r.branch)})`}
                      className="focus-ring col-span-2 flex h-11 items-center justify-center gap-2 rounded-2xl text-xs text-muted hover:bg-danger-soft hover:text-danger sm:col-span-1 sm:w-9 md:h-10">
                      <Trash2 size={16} /><span className="sm:hidden">Remove this shift</span>
                    </button>
                  </div>
                  {err && <p className="px-1 pt-1 text-xs text-danger">{err}</p>}
                </li>
              );
            })}
          </ul>
          {!rows.length && !fixedRows.length && <p className="text-sm text-muted">No shifts. {person.id} can't be booked until they have at least one.</p>}
          {fixedRows.length > 0 && (
            <div className="mt-2 rounded-2xl bg-panel px-3 py-2 text-xs text-muted">
              <div className="mb-1 font-medium text-ink">At other branches (the owner changes these)</div>
              {fixedRows.map((r, i) => <div key={i}>{dayName(r.weekday)} · {branchName(r.branch)} · {t(r.start)}–{t(r.end)}</div>)}
            </div>
          )}
          <Button variant="soft" icon={Plus} size="sm" className="mt-2" onClick={addRow} disabled={!branchIds.some(own)}>Add shift</Button>
          <p className="mt-2 text-xs text-muted">Saving replaces {isManager ? "the shifts at your branch" : `all of ${person.id}'s shifts`}. Booked appointments that end up outside the new hours stay and show in Needs action.</p>
        </fieldset>
      )}

      {isStylist && (
        <fieldset className="mt-5">
          <legend className="label mb-2 font-medium">Services they do</legend>
          {!canSetServices && <p className="mb-2 text-xs text-muted">{person.id} also works at another branch, so only the owner changes their services.</p>}
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Services they do">
            {[[true, "Every service"], [false, "Only some"]].map(([v, label]) => (
              <button key={label} type="button" role="radio" aria-checked={allServices === v} disabled={!canSetServices}
                onClick={() => { setAllServices(v); setCheck(null); }}
                className={`focus-ring touch-hit min-h-11 rounded-lg px-3 py-2 text-xs font-medium ring-1 transition md:min-h-0 disabled:cursor-not-allowed disabled:opacity-60 ${allServices === v ? "bg-accent text-white ring-accent" : "bg-white text-ink ring-line hover:bg-panel"}`}>
                {label}
              </button>
            ))}
          </div>
          {!allServices && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {services.map((s) => (
                <label key={s.id} className={`flex min-h-11 items-center gap-2 rounded-xl bg-panel px-3 py-2 text-sm md:min-h-0 ${canSetServices ? "cursor-pointer" : "opacity-60"}`}>
                  <input type="checkbox" className="h-4 w-4 accent-[var(--color-accent)]" disabled={!canSetServices} checked={picked.includes(s.id)}
                    onChange={() => { setPicked((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id])); setCheck(null); }} />
                  {s.name}
                </label>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs text-muted">Bookings, free times and WhatsApp offer {person.id} only for these. Bookings already made stay.</p>
        </fieldset>
      )}

      {check && !check.ok && <ErrorNote result={{ ok: false, message: check.message }} />}
      <ErrorNote result={result} />
    </Modal>
  );
}
