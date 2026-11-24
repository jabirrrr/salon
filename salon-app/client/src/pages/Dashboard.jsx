import { useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, CalendarCheck2, CheckCheck, Clock3, Coffee, IndianRupee, Scissors, UserMinus, CalendarOff, ChevronRight } from "lucide-react";
import Shell from "../components/Shell.jsx";
import AppointmentPanel from "../components/AppointmentPanel.jsx";
import { useStore } from "../store.jsx";
import { needsAction } from "../lib/rules.js";
import { branchToday, breaksToday, LABELS, last7Days, nextUp, staffNow, todayCounts } from "../lib/dashboard.js";
import { fmtDate, fmtDateLong, rupees } from "../lib/time.js";
import { Avatar, Empty } from "../components/ui.jsx";

// Dashboard for owner and branch managers (developer request 2026-11-24). Everything comes from the data the
// server already sent (GET /api/bootstrap, limited to the user's branches) and the demo clock — never the real
// clock. No phone numbers anywhere. "Booked value" is not money received (governance rule K5).
export default function Dashboard() {
  const { db, user, myBranches, now, t } = useStore();
  const [open, setOpen] = useState(null);

  if (!now?.date) return <div className="grid min-h-full place-items-center p-8 text-sm text-muted">Loading…</div>;

  const ids = myBranches.map((b) => b.id);
  const counts = todayCounts(db, ids, now);
  const staff = staffNow(db, ids, now);
  const next = nextUp(db, ids, now, 5);
  const na = needsAction(db, ids);
  const breaks = breaksToday(db, ids, now);
  const days = last7Days(db, ids, now);
  const who = user.role === "owner" ? "All branches" : myBranches.map((b) => b.name).join(", ");
  const name = (id) => db.branches.find((b) => b.id === id)?.name ?? id;
  const svc = (id) => db.services.find((s) => s.id === id)?.name ?? "";
  const firstName = (id) => (db.customers.find((c) => c.id === id)?.name ?? "Customer").split(" ")[0];

  return (
    <Shell title="Dashboard" subtitle={`${fmtDateLong(now.date)} · ${who}`} showBranch={false}>
      {/* KPI tiles for today */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile icon={CalendarCheck2} label={LABELS.bookingsToday} value={counts.bookingsToday} />
        <Tile icon={Clock3} label={LABELS.stillToCome} value={counts.stillToCome} />
        <Tile icon={CheckCheck} label={LABELS.completed} value={counts.completed} />
        <Link to="/needs-action" className="focus-ring rounded-[1.5rem]">
          <Tile icon={BellRing} label={LABELS.needsAction} value={counts.needsAction} alert={counts.needsAction > 0} link />
        </Link>
        <Tile icon={IndianRupee} label={LABELS.bookedValue} value={rupees(counts.bookedValue)} />
        <Tile icon={Scissors} label={LABELS.staff} value={staff.working.length}
          sub={`${staff.working.length} working · ${staff.onBreak.length} on break · ${staff.absent.length} absent today`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        {/* Branch cards */}
        <section aria-label="Branches today" className="grid min-w-0 gap-4 sm:grid-cols-2">
          {!myBranches.length && <Empty title="No branches to show." />}
          {myBranches.map((b) => {
            const c = branchToday(db, b.id, now);
            return (
              <article key={b.id} className="card min-w-0 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{b.name}</h2>
                  <span className="text-xs text-muted">{b.area}</span>
                  {c.closure && <span className="pill pill-needs !py-0.5 !pr-3 text-[11px]">Closed today · {c.closure.label}</span>}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <Mini label="Completed" value={c.completed} />
                  <Mini label="Still booked" value={c.stillBooked} />
                </div>
                <div className="mt-3 rounded-2xl bg-panel px-3 py-2 text-xs">
                  <div className="label mb-0.5">Next booking</div>
                  {c.next ? (
                    <button className="text-left hover:underline" onClick={() => setOpen(c.next.id)}>
                      {c.next.date !== now.date && `${fmtDate(c.next.date)} · `}{t(c.next.start)} · {c.next.stylist} · {svc(c.next.service)}
                    </button>
                  ) : <span className="text-muted">Nothing upcoming.</span>}
                </div>
                <div className="mt-3 text-xs">
                  <div className="label mb-1">On shift today</div>
                  {c.stylists.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {c.stylists.map((s) => (
                        <span key={s.st} className={`rounded-full px-2 py-0.5 ${s.status === "working" ? "bg-[#e8f8ef] text-[#1d6f4d]" : s.status === "break" ? "bg-[#e4e5ee] text-[#5b5d78]" : s.status === "absent" ? "bg-[#fff1f2] text-[#a1203a]" : "bg-panel text-muted"}`}>
                          {s.st}{s.status === "break" ? ` · break until ${t(s.breakUntil)}` : s.status === "absent" ? " · absent" : s.status === "off" ? " · off now" : ""}
                        </span>
                      ))}
                    </div>
                  ) : <span className="text-muted">Nobody on shift today.</span>}
                </div>
                {c.absences.length > 0 && (
                  <div className="mt-2 flex items-start gap-1.5 text-xs text-muted">
                    <UserMinus size={13} className="mt-0.5 shrink-0" />
                    <span>{c.absences.map((a) => `${a.stylist} absent${a.reason ? ` (${a.reason})` : ""}`).join(", ")}</span>
                  </div>
                )}
              </article>
            );
          })}
        </section>

        <div className="min-w-0 space-y-5">
          {/* Next up */}
          <section className="card p-4">
            <h2 className="mb-2 font-semibold">Next up</h2>
            {next.length ? (
              <ol className="space-y-1.5">
                {next.map((x) => (
                  <li key={x.id}>
                    <button onClick={() => setOpen(x.id)} className="focus-ring flex w-full items-center gap-3 rounded-2xl bg-panel px-3 py-2 text-left text-sm hover:bg-[#e9ebf8]">
                      <span className="w-20 shrink-0 text-xs font-semibold">{x.date !== now.date ? <>{fmtDate(x.date)}<br /></> : null}{t(x.start)}</span>
                      <span className="min-w-0 flex-1 truncate">{firstName(x.customer)} · {svc(x.service)}</span>
                      <span className="shrink-0 text-xs text-muted">{x.stylist} · {name(x.branch)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-muted">No upcoming bookings.</p>}
          </section>

          {/* Needs action preview */}
          <section className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-semibold">Needs action</h2>
              {na.length > 0 && <Link to="/needs-action" className="flex items-center text-xs text-accent hover:underline">See all <ChevronRight size={13} /></Link>}
            </div>
            {na.length ? (
              <ul className="space-y-1.5">
                {na.slice(0, 3).map((n) => (
                  <li key={n.appt.id}>
                    <button onClick={() => setOpen(n.appt.id)} className="focus-ring w-full rounded-2xl bg-[#fff6e8] px-3 py-2 text-left text-xs text-[#7a4b12] hover:brightness-95">
                      <span className="font-medium">{fmtDate(n.appt.date)} {t(n.appt.start)} · {name(n.appt.branch)}</span> — {n.reason}
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">Nothing needs action.</p>}
          </section>

          {/* Breaks today */}
          <section className="card p-4">
            <h2 className="mb-2 flex items-center gap-2 font-semibold"><Coffee size={15} /> Breaks today</h2>
            {breaks.length ? (
              <ul className="space-y-1.5">
                {breaks.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-panel px-3 py-2 text-xs">
                    <Avatar name={b.stylist} size="xs" />
                    <span className="font-medium">{b.stylist}</span>
                    <span>{t(b.start)}–{t(b.end)}</span>
                    {b.over && <span className="ml-auto rounded-full bg-[#fff1f2] px-2 py-0.5 text-[11px] font-medium text-[#a1203a]">Over 90 min</span>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No breaks reported today.</p>}
          </section>

          {/* Last 7 days */}
          <section className="card p-4">
            <h2 className="mb-3 font-semibold">Last 7 days</h2>
            <Bars days={days} />
          </section>
        </div>
      </div>

      {open && <AppointmentPanel key={open} apptId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </Shell>
  );
}

function Tile({ icon: Icon, label, value, sub, alert, link }) {
  return (
    <div className={`card h-full p-4 ${link ? "transition hover:-translate-y-0.5" : ""}`}>
      <div className="flex items-center gap-2 text-xs text-muted">
        <span className={`grid h-7 w-7 place-items-center rounded-full ${alert ? "bg-[#ffe0ec] text-[#9b3569]" : "bg-accent-soft text-accent"}`}><Icon size={14} /></span>
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-muted">{sub}</div>}
    </div>
  );
}

function Mini({ label, value }) {
  return (
    <div className="rounded-2xl bg-panel px-3 py-2">
      <div className="label">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}

/** Bookings per day (booked + completed). Plain CSS bars with text labels for screen readers. */
function Bars({ days }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((s, d) => s + d.count, 0);
  return (
    <figure>
      <div role="list" aria-label={`Bookings per day, last 7 days: ${total} in total`} className="flex h-28 items-end gap-2">
        {days.map((d) => (
          <div key={d.date} role="listitem" aria-label={`${fmtDate(d.date)}: ${d.count} booking${d.count === 1 ? "" : "s"}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[11px] font-medium" aria-hidden="true">{d.count}</span>
            <div className="w-full rounded-t-lg bg-gradient-to-t from-[#2f7bf5] to-[#8b5cf6]" style={{ height: `${(d.count / max) * 100}%`, minHeight: d.count ? 4 : 2, opacity: d.count ? 1 : 0.25 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2" aria-hidden="true">
        {days.map((d) => <span key={d.date} className="min-w-0 flex-1 truncate text-center text-[10px] text-muted">{fmtDate(d.date).slice(0, 3)}</span>)}
      </div>
      <figcaption className="mt-2 text-[11px] text-muted">Booked + completed, by appointment date.</figcaption>
    </figure>
  );
}
