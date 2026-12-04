import { useState } from "react";
import { Plus, Trash2, Store, CalendarOff, UserMinus, Clock3, Star, ExternalLink, Navigation } from "lucide-react";
import Shell from "../components/Shell.jsx";
import { useStore } from "../store.jsx";
import { shiftOn, stylistsAt } from "../lib/rules.js";
import { dayName, fmtDate } from "../lib/time.js";
import { Avatar, Button, ErrorNote, Field, inputCls, Modal } from "../components/ui.jsx";
import Select from "../components/Select.jsx";
import { parsePoint, parseRange, pointText, mapsLink, RANGE } from "../lib/geo.js";

// D13-G: the branch's Google review link. After a visit is marked completed, every customer (same message for all)
// gets a WhatsApp thank-you with this link. Owner edits (branch setting, R-1); branch managers see it.
const GOOGLE_HOSTS = ["g.page", "maps.app.goo.gl", "goo.gl", "search.google.com", "www.google.com", "google.com", "maps.google.com", "g.co"];
function ReviewLink({ branch }) {
  const { api, user } = useStore();
  const isOwner = ["owner", "gm", "manager"].includes(user.role);   // BM-2: a manager edits their own branch (the only ones they see)
  const saved = branch.googleReviewUrl ?? "";
  const [value, setValue] = useState(saved);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lastBranch, setLastBranch] = useState(branch.id);
  if (lastBranch !== branch.id) { setLastBranch(branch.id); setValue(saved); setError(null); }   // branch switched

  const save = async (url) => {
    setError(null);
    const v = url.trim();
    if (v) {
      let ok = false;
      try { const u = new URL(v); ok = u.protocol === "https:" && GOOGLE_HOSTS.includes(u.hostname.toLowerCase()); } catch { ok = false; }
      if (!ok) return setError({ message: "Paste the review link from your Google Business Profile (it starts with https://g.page/ or a Google address)." });
    }
    setBusy(true);
    const r = await api.setReviewLink(branch.id, v || null);
    setBusy(false);
    if (!r.ok) return setError({ ...r, message: r.code === "VALIDATION_FAILED" ? "That doesn't look like a Google review link." : r.message });
    setValue(r.data.url ?? "");
    api.notify(r.data.url ? `${branch.name}: Google review link saved` : `${branch.name}: Google review link removed`);
  };

  return (
    <section className="card card-pad lg:col-span-2">
      <h2 className="mb-1 flex items-center gap-2 text-base font-medium"><Star size={16} /> Google reviews</h2>
      <p className="mb-3 text-xs text-muted">
        After a visit is marked completed, the customer gets a WhatsApp thank-you{saved ? " with this link" : ""}. Every customer gets the same message.
      </p>
      {isOwner ? (
        // phones: the box takes the whole row and the buttons go below it; wider screens: one row. Buttons match the 40px box.
        <div className="flex flex-wrap items-start gap-2">
          <input className={`${inputCls} min-w-0 flex-none sm:w-auto sm:flex-1`} value={value} maxLength={300} placeholder="https://g.page/r/…/review"
            aria-label={`Google review link for ${branch.name}`} onChange={(e) => { setValue(e.target.value); setError(null); }} />
          <Button onClick={() => save(value)} disabled={busy || value.trim() === saved}>{busy ? "Saving…" : "Save"}</Button>
          {saved && <Button variant="ghost" onClick={() => save("")} disabled={busy}>Remove</Button>}
        </div>
      ) : (
        <p className="text-sm">{saved ? <a className="inline-flex items-center gap-1 text-accent underline" href={saved} target="_blank" rel="noreferrer noopener">{saved} <ExternalLink size={12} /></a> : "No link yet. The owner or the branch manager can add it."}</p>
      )}
      {isOwner && <p className="mt-2 text-xs text-muted">Where to find it: Google Business Profile → "Ask for reviews" → copy the link. Leave empty to send the thank-you without a link.</p>}
      <ErrorNote result={error && { ok: false, ...error }} />
    </section>
  );
}

// Branch locations (developer 2026-12-05): every branch the person manages, each with its own map point and range,
// in one card (the owner sees all branches; a manager their own). On WhatsApp a customer sends their location, types a
// branch name, or types an address (Google finds it): they are offered the branches within range, nearest first.
// The hand-made "areas this branch serves" list was removed (geocoding replaces it).
function BranchLocationRow({ branch, canEdit }) {
  const { api } = useStore();
  const savedPoint = pointText(branch);
  const savedRange = String(branch.rangeKm ?? 5);
  const [point, setPoint] = useState(savedPoint);
  const [range, setRange] = useState(savedRange);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lastSaved, setLastSaved] = useState(savedPoint + "|" + savedRange);
  if (lastSaved !== savedPoint + "|" + savedRange) { setLastSaved(savedPoint + "|" + savedRange); setPoint(savedPoint); setRange(savedRange); }   // reloaded
  const dirty = point.trim() !== savedPoint || range.trim() !== savedRange;

  const save = async () => {
    const p = parsePoint(point);
    if (!p) return setError({ message: "Paste the map point as two numbers, for example 12.9249, 80.1000 (right-click the spot in Google Maps, then click the numbers to copy them)." });
    const r = parseRange(range);
    if (r == null) return setError({ message: `Enter the range in km, from ${RANGE.min} to ${RANGE.max} (steps of 0.5).` });
    setBusy(true);
    const res = await api.setBranchMap(branch.id, { ...p, rangeKm: r });
    setBusy(false);
    if (!res.ok) return setError(res);
    setPoint(`${p.lat}, ${p.lng}`); setRange(String(r)); setError(null);
    api.notify(`${branch.name}: map point saved`);
  };

  const mapsCheck = savedPoint && (
    <a className="touch-hit inline-flex items-center gap-1 py-1.5 text-xs text-link hover:underline" href={mapsLink(branch)} target="_blank" rel="noreferrer noopener"
      aria-label={`Check the point of ${branch.name} on Google Maps`}>
      <ExternalLink size={12} aria-hidden="true" /> Check on Google Maps
    </a>
  );

  return (
    <li className="rounded-2xl bg-panel p-3 lg:bg-transparent lg:p-0 lg:py-3">
      {/* phones: one card per branch, fields stacked; wide screens: one aligned row per branch */}
      <div className="grid gap-3 lg:grid-cols-[11rem_minmax(0,1fr)_8rem_auto_10rem] lg:items-center">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium" title={branch.name}>{branch.name}</div>
          <div className="truncate text-xs text-muted" title={branch.address}>{branch.address}</div>
        </div>
        {canEdit ? (
          <>
            <label className="block min-w-0">
              <span className="label mb-1 block font-medium lg:sr-only">Map point</span>
              <input className={inputCls} value={point} maxLength={300} placeholder="12.9249, 80.1000" inputMode="decimal"
                aria-label={`Map point of ${branch.name}`} onChange={(e) => { setPoint(e.target.value); setError(null); }} />
            </label>
            <label className="block">
              <span className="label mb-1 block font-medium lg:sr-only">Serves up to (km)</span>
              <input className={inputCls} value={range} maxLength={4} inputMode="decimal" aria-label={`Range of ${branch.name} in km`}
                onChange={(e) => { setRange(e.target.value.replace(/[^\d.]/g, "")); setError(null); }} />
            </label>
            <Button className="self-start lg:self-auto" onClick={save} disabled={busy || !dirty} aria-label={`Save the map point of ${branch.name}`}>{busy ? "Saving…" : "Save"}</Button>
          </>
        ) : (
          <p className="text-sm lg:col-span-3">{savedPoint ? `${savedPoint} · serves up to ${savedRange} km` : "No map point yet."}</p>
        )}
        <div>{mapsCheck || <span className="text-xs text-warning">No map point yet: customers sending a location won't be matched to this branch.</span>}</div>
      </div>
      <ErrorNote result={error && { ok: false, ...error }} />
    </li>
  );
}

function BranchLocations() {
  const { user, myBranches } = useStore();
  const canEdit = ["owner", "gm", "manager"].includes(user.role);   // the server checks each branch again
  const branches = myBranches;   // the owner: every branch; a general manager: theirs; a branch manager: their own
  return (
    <section className="card card-pad lg:col-span-2">
      <h2 className="mb-1 flex items-center gap-2 text-base font-medium"><Navigation size={16} /> Branch locations</h2>
      <p className="mb-3 text-xs text-muted">
        On WhatsApp a customer sends their location, or types a branch name or an address. They are offered the branches within range, nearest first
        (straight-line distance). Their location isn't saved. To copy a point: in Google Maps, right-click the branch, then click the numbers.
      </p>
      <div className="hidden grid-cols-[11rem_minmax(0,1fr)_8rem_auto_10rem] gap-3 border-b border-line pb-2 text-xs font-medium text-muted lg:grid">
        <span>Branch</span><span>Map point</span><span>Serves up to (km)</span><span className="w-20" /><span />
      </div>
      <ul className="space-y-2 lg:space-y-0 lg:divide-y lg:divide-line">
        {branches.map((b) => <BranchLocationRow key={b.id} branch={b} canEdit={canEdit} />)}
      </ul>
    </section>
  );
}

// W5 Working hours: branch hours, stylist shifts, closures and absences (owner and branch manager).
export default function Hours() {
  const { db, branchId, api, now, t } = useStore();
  const [modal, setModal] = useState(null);
  const br = db.branches.find((b) => b.id === branchId);
  const closures = db.closures.filter((c) => c.branch === branchId);
  const stylists = stylistsAt(db, branchId);
  const absences = db.absences.filter((a) => stylists.includes(a.stylist));

  return (
    <Shell title="Hours & closures" subtitle={`${br.name} · opening hours, shifts, closures and absences`}>
      {/* Full-width cards; only Closures and Absences sit side by side on wide screens */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card card-pad lg:col-span-2">
          <h2 className="mb-3 flex items-center gap-2 text-base font-medium"><Store size={16} /> Branch hours</h2>
          {/* phones: 4 + 3 tiles, so "10:00 / 20:00" has room; wider screens: one row of 7 */}
          <div className="grid grid-cols-4 gap-2 text-center sm:grid-cols-7">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => {
              const h = br.hours[d];
              return (
                <div key={d} className={`rounded-2xl px-1 py-3 ${h ? "bg-panel" : "bg-[repeating-linear-gradient(135deg,#eceef6_0,#eceef6_6px,#f3f4fc_6px,#f3f4fc_12px)]"}`}>
                  <div className="text-xs font-medium">{dayName(d)}</div>
                  <div className="mt-1 text-xs leading-tight text-muted">{h ? <>{t(h.open)}<br />{t(h.close)}</> : "Closed"}</div>
                </div>
              );
            })}
          </div>
        </section>

        <ReviewLink branch={br} />

        <BranchLocations />

        <section className="card card-pad lg:col-span-2">
          <h2 className="mb-3 flex items-center gap-2 text-base font-medium"><Clock3 size={16} /> Stylist shifts at {br.name}</h2>
          {/* @container: a narrow card (phones) puts the 7 day dots on their own line, in 7 equal columns, never wrapped */}
          <div className="@container space-y-2">
            {stylists.map((st) => {
              const sh = db.shifts.filter((s) => s.stylist === st && s.branch === branchId);
              return (
                <div key={st} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-panel px-3 py-2 @md:flex-nowrap">
                  <Avatar name={st} size="sm" />
                  <span className="w-10 text-sm font-medium">{st}</span>
                  <div className="order-last grid w-full grid-cols-7 justify-items-center gap-1 @md:order-none @md:flex @md:w-auto @md:flex-1 @md:justify-start">
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                      const s = sh.find((x) => x.day === d);
                      return <span key={d} title={s ? `${t(s.start)}–${t(s.end)}` : "Not here"} className={`grid h-7 w-7 place-items-center rounded-full text-xs ${s ? "bg-accent text-white" : "bg-white text-muted"}`}>{dayName(d)[0]}</span>;
                    })}
                  </div>
                  <span className="ml-auto whitespace-nowrap text-xs text-muted @md:ml-0">{sh[0] ? `${t(sh[0].start)}–${t(sh[0].end)}` : ""}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted">Shifts are saved per branch. The owner changes them on the Staff page: Edit next to the stylist.</p>
        </section>

        <section className="card card-pad">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-medium"><CalendarOff size={16} /> Closures</h2>
            <Button variant="soft" icon={Plus} onClick={() => setModal("closure")}>Add closure</Button>
          </div>
          {closures.map((c) => (
            // the label and dates wrap inside their own box, so the delete button always stays on the row
            <div key={c.id} className="mb-2 flex items-center gap-3 rounded-2xl bg-panel px-4 py-3">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                <span className="pill pill-needs !pr-3 max-w-full" title={c.label}><span className="truncate">{c.label}</span></span>
                <span className="text-sm">{fmtDate(c.from)}{c.to !== c.from ? ` – ${fmtDate(c.to)}` : ""}</span>
              </div>
              <button onClick={async () => { const r = await api.removeClosure(c.id); api.notify(r.ok ? "Closure removed" : r.message, r.ok ? "ok" : "error"); }} className="focus-ring touch-hit grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-panel hover:text-danger" aria-label="Remove closure"><Trash2 size={16} /></button>
            </div>
          ))}
          {!closures.length && <p className="text-sm text-muted">No closures.</p>}
          <p className="mt-2 text-xs text-muted">Bookings already made on a closed day go to Needs action; they are never cancelled automatically.</p>
        </section>

        <section className="card card-pad">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-medium"><UserMinus size={16} /> Absences</h2>
            <Button variant="soft" icon={Plus} onClick={() => setModal("absence")}>Add absence</Button>
          </div>
          {absences.map((a) => (
            <div key={a.id + a.date} className="mb-2 flex items-center gap-3 rounded-2xl bg-panel px-4 py-3">
              <Avatar name={a.stylist} size="xs" />
              <span className="text-sm font-medium">{a.stylist}</span>
              <span className="text-sm">{fmtDate(a.date)}</span>
              <span className="min-w-0 truncate text-xs text-muted" title={a.reason}>{a.reason}</span>
              <button onClick={async () => { const r = await api.removeAbsence(a.id); api.notify(r.ok ? "Absence removed" : r.message, r.ok ? "ok" : "error"); }} className="focus-ring touch-hit ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-panel hover:text-danger" aria-label="Remove absence"><Trash2 size={16} /></button>
            </div>
          ))}
          {!absences.length && <p className="text-sm text-muted">No absences.</p>}
        </section>
      </div>

      {modal === "closure" && <ClosureModal branch={br} onClose={() => setModal(null)} today={now.date} />}
      {modal === "absence" && <AbsenceModal stylists={stylists} onClose={() => setModal(null)} today={now.date} />}
    </Shell>
  );
}

function ClosureModal({ branch, onClose, today }) {
  const { api } = useStore();
  const [f, setF] = useState({ label: "", from: today, to: today });
  const [r, setR] = useState(null);
  const save = async () => {
    const res = await api.addClosure({ branch: branch.id, ...f });
    setR(res);
    if (res.ok) {
      api.notify(`${branch.name} closed: ${f.label}${res.affected ? ` · ${res.affected} booking${res.affected === 1 ? "" : "s"} need action` : ""}`);
      onClose();
    }
  };
  return (
    <Modal title={`Close ${branch.name}`} subtitle="Affected bookings will appear under Needs action." onClose={onClose}
      footer={<><Button variant="soft" onClick={onClose}>Close</Button><Button onClick={save}>Save closure</Button></>}>
      <div className="space-y-3">
        <Field label="Label"><input autoFocus value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="e.g. Staff training (test label)" className={inputCls} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From"><input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} className={inputCls} /></Field>
          <Field label="To"><input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} className={inputCls} /></Field>
        </div>
        <ErrorNote result={r} />
      </div>
    </Modal>
  );
}

function AbsenceModal({ stylists, onClose, today }) {
  const { api, db, branchId, t } = useStore();
  const [f, setF] = useState({ stylist: stylists[0], date: today, reason: "" });
  const [r, setR] = useState(null);
  // Decision R-1a: an absence belongs to the stylist, so it also covers their OTHER branches that day.
  // Warn before saving: which other branches, and how many of their bookings will need action.
  const booked = db.appointments.filter((x) => x.stylist === f.stylist && x.date === f.date && x.state === "booked");
  const elsewhere = db.branches
    .filter((b) => b.id !== branchId && (shiftOn(db, f.stylist, b.id, f.date) || booked.some((x) => x.branch === b.id)))
    .map((b) => ({ b, rows: booked.filter((x) => x.branch === b.id) }));
  const save = async () => {
    const res = await api.addAbsence(f);
    setR(res);
    if (res.ok) { api.notify(`${f.stylist} marked absent`); onClose(); }
  };
  return (
    <Modal title="Add absence" subtitle="The stylist can't be booked that day." onClose={onClose}
      footer={<><Button variant="soft" onClick={onClose}>Close</Button><Button onClick={save}>Save absence</Button></>}>
      <div className="space-y-3">
        <Field label="Stylist"><Select value={f.stylist} onChange={(v) => setF({ ...f, stylist: v })} options={stylists} /></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={inputCls} /></Field>
        <Field label="Reason (required)"><input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="e.g. sick" className={inputCls} /></Field>
        {elsewhere.length > 0 && (
          <div role="status" className="rounded-2xl bg-warning-soft px-4 py-3 text-sm text-warning">
            <div className="font-medium">{f.stylist} also works at {elsewhere.map((e) => e.b.name).join(" and ")} that day.</div>
            {elsewhere.map((e) => (
              <div key={e.b.id} className="mt-1 text-xs">
                {e.b.name}: {e.rows.length ? `${e.rows.length} booking${e.rows.length === 1 ? "" : "s"} (${e.rows.map((x) => t(x.start)).join(", ")}) will move to Needs action` : "no bookings yet, but nobody can book them there"}
              </div>
            ))}
            <div className="mt-1 text-xs">Nothing is cancelled automatically.</div>
          </div>
        )}
        <ErrorNote result={r} />
      </div>
    </Modal>
  );
}
