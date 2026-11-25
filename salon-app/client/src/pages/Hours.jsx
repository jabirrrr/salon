import { useState } from "react";
import { Plus, Trash2, Store, CalendarOff, UserMinus, Clock3 } from "lucide-react";
import Shell from "../components/Shell.jsx";
import { useStore } from "../store.jsx";
import { shiftOn, stylistsAt } from "../lib/rules.js";
import { dayName, fmtDate } from "../lib/time.js";
import { Avatar, Button, ErrorNote, Field, inputCls, Modal } from "../components/ui.jsx";
import Select from "../components/Select.jsx";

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
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card card-pad">
          <h2 className="mb-3 flex items-center gap-2 text-base font-medium"><Store size={16} /> Branch hours</h2>
          <div className="grid grid-cols-7 gap-2 text-center">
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

        <section className="card card-pad">
          <h2 className="mb-3 flex items-center gap-2 text-base font-medium"><Clock3 size={16} /> Stylist shifts at {br.name}</h2>
          <div className="space-y-2">
            {stylists.map((st) => {
              const sh = db.shifts.filter((s) => s.stylist === st && s.branch === branchId);
              return (
                <div key={st} className="flex items-center gap-3 rounded-2xl bg-panel px-3 py-2">
                  <Avatar name={st} size="sm" />
                  <span className="w-10 text-sm font-medium">{st}</span>
                  <div className="flex flex-1 flex-wrap gap-1">
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                      const s = sh.find((x) => x.day === d);
                      return <span key={d} title={s ? `${t(s.start)}–${t(s.end)}` : "Not here"} className={`grid h-7 w-7 place-items-center rounded-full text-xs ${s ? "bg-accent text-white" : "bg-white text-muted"}`}>{dayName(d)[0]}</span>;
                    })}
                  </div>
                  <span className="text-xs text-muted">{sh[0] ? `${t(sh[0].start)}–${t(sh[0].end)}` : ""}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted">Shifts are saved per branch. The owner changes shifts on the Staff &amp; services page.</p>
        </section>

        <section className="card card-pad">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-medium"><CalendarOff size={16} /> Closures</h2>
            <Button variant="soft" icon={Plus} onClick={() => setModal("closure")}>Add closure</Button>
          </div>
          {closures.map((c) => (
            <div key={c.id} className="mb-2 flex items-center gap-3 rounded-2xl bg-panel px-4 py-3">
              <span className="pill pill-needs !pr-3">{c.label}</span>
              <span className="text-sm">{fmtDate(c.from)}{c.to !== c.from ? ` – ${fmtDate(c.to)}` : ""}</span>
              <button onClick={async () => { const r = await api.removeClosure(c.id); api.notify(r.ok ? "Closure removed" : r.message, r.ok ? "ok" : "error"); }} className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-panel hover:text-danger" aria-label="Remove closure"><Trash2 size={16} /></button>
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
              <span className="text-xs text-muted">{a.reason}</span>
              <button onClick={async () => { const r = await api.removeAbsence(a.id); api.notify(r.ok ? "Absence removed" : r.message, r.ok ? "ok" : "error"); }} className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-panel hover:text-danger" aria-label="Remove absence"><Trash2 size={16} /></button>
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
