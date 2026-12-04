import { useState } from "react";
import { ChevronLeft, ChevronRight, Info, Star } from "lucide-react";
import Shell from "../components/Shell.jsx";
import { useStore } from "../store.jsx";
import { weeklySummary } from "../lib/summary.js";
import { isLate } from "../lib/rules.js";
import { addDays, fmtDate, rupees } from "../lib/time.js";
import { Avatar, Modal, SourceTag, StatePill } from "../components/ui.jsx";
import AppointmentPanel from "../components/AppointmentPanel.jsx";

// Weekly summary (PRD §14, §30.8). "Booked value" is never money received (governance rule K5).
export default function Summary() {
  const { db, myBranches, t } = useStore();
  const [week, setWeek] = useState("2026-11-23");
  const [list, setList] = useState(null); // { title, rows } — the bookings behind one count
  const [open, setOpen] = useState(null);
  const rows = myBranches.map((b) => ({ b, s: weeklySummary(db, b.id, week) }));

  return (
    <Shell title="Weekly summary" subtitle="Counted by appointment start date, per branch" showBranch={false}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-0.5 rounded-xl border border-line bg-surface p-0.5">
          <button aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))} className="focus-ring grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-panel hover:text-ink md:h-10 md:w-10"><ChevronLeft size={18} strokeWidth={1.75} /></button>
          <span className="px-2 text-sm font-semibold">{fmtDate(week)} – {fmtDate(addDays(week, 6))}</span>
          <button aria-label="Next week" onClick={() => setWeek(addDays(week, 7))} className="focus-ring grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-panel hover:text-ink md:h-10 md:w-10"><ChevronRight size={18} strokeWidth={1.75} /></button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {rows.map(({ b, s }) => {
          const parts = [
            ["completed", "Completed", s.completed, (x) => x.state === "completed"],
            ["booked", "Still booked", s.stillBooked, (x) => x.state === "booked"],
            ["cancelled", "Cancelled · late", s.cancelledLate, (x) => x.state === "cancelled" && isLate(db, x)],
            ["cancelled", "Cancelled · not late", s.cancelledNotLate, (x) => x.state === "cancelled" && x.cancel?.by === "customer" && !isLate(db, x)],
            ["rescheduled", "Cancelled · salon", s.cancelledSalon, (x) => x.state === "cancelled" && x.cancel?.by === "salon"],
            ["no_show", "No-show", s.noShow, (x) => x.state === "no_show"],
            ["rescheduled", "Moved", s.rescheduled, (x) => x.state === "rescheduled"],
          ];
          return (
            <section key={b.id} className="rise card card-pad">
              <div className="flex items-baseline justify-between">
                <h2 className="t-card">{b.name}</h2>
                <span className="text-sm text-muted">{s.total} booking{s.total === 1 ? "" : "s"}</span>
              </div>
              <div className="mt-4 space-y-2">
                {parts.map(([tone, label, n, match]) => (
                  <button
                    key={label}
                    disabled={!n}
                    onClick={() => setList({ title: `${b.name} · ${label}`, rows: db.appointments.filter((x) => x.branch === b.id && x.date >= week && x.date <= addDays(week, 6) && match(x)) })}
                    title={n ? "Show these bookings" : "None this week"}
                    className={`pill focus-ring !h-auto min-h-11 w-full justify-between !py-1.5 !pl-4 text-[13px] transition md:min-h-10 ${n ? `pill-${tone} hover:opacity-90` : "cursor-default bg-panel text-muted"}`}
                  >
                    {label}
                    <span className="flex items-center gap-1">{n > 0 && <ChevronRight size={14} className="opacity-60" />}<span className="pill-badge">{n}</span></span>
                  </button>
                ))}
              </div>
              <div className="mt-5">
                <div className="label mb-2">By source</div>
                <div className="flex h-3 overflow-hidden rounded-full bg-panel">
                  <div className="bg-[#1d5fd6]" style={{ width: `${s.total ? (s.desk / s.total) * 100 : 0}%` }} />
                  <div className="bg-[#7fb0ff]" style={{ width: `${s.total ? (s.whatsapp / s.total) * 100 : 0}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-xs">
                  <span>Desk {s.desk}</span><span>WhatsApp {s.whatsapp}</span>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-panel p-3">
                <div>
                  <div className="label">Booked value (not collected)</div>
                  <div className="font-medium">{rupees(s.bookedValue)}</div>
                </div>
                <div>
                  <div className="label">Rating (internal)</div>
                  <div className="flex items-center gap-1 font-medium">{s.ratingAvg ? <><Star size={14} className="fill-warning-solid text-warning-solid" />{s.ratingAvg.toFixed(1)} <span className="text-xs font-normal text-muted">from {s.ratingCount}</span></> : <span className="text-sm font-normal text-muted">None</span>}</div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
      <p className="mt-5 flex items-start gap-2 text-xs text-muted">
        <Info size={14} className="mt-0.5 shrink-0" />
        Booked value is not money received. Check your billing tool for collections.
      </p>
      {list && (
        <Modal title={list.title} subtitle={`${list.rows.length} booking${list.rows.length === 1 ? "" : "s"} · tap one to open it`} onClose={() => setList(null)}>
          <div className="space-y-2 pb-2">
            {list.rows.map((x) => {
              const c = db.customers.find((k) => k.id === x.customer);
              return (
                <button key={x.id} onClick={() => setOpen(x.id)} className="focus-ring flex min-h-12 w-full items-center gap-3 rounded-xl bg-panel px-3 py-3 text-left hover:bg-panel-hover">
                  <Avatar name={c.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{c.name} <span className="font-mono text-xs text-muted">{x.id}</span></div>
                    <div className="flex items-center gap-2 text-xs text-muted">{fmtDate(x.date)} · {t(x.start)} · {x.stylist} <SourceTag source={x.source} /></div>
                  </div>
                  <StatePill state={x.state} />
                  <ChevronRight size={16} className="text-muted" />
                </button>
              );
            })}
          </div>
        </Modal>
      )}
      {open && <AppointmentPanel key={open} apptId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </Shell>
  );
}
