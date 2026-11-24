import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, BarChart3, Camera, ImageIcon, BellRing, CalendarCheck2, Coffee, Eye, IndianRupee, LayoutGrid, RefreshCw, Scissors, SlidersHorizontal, UserMinus,
} from "lucide-react";
import Shell from "../components/Shell.jsx";
import AppointmentPanel from "../components/AppointmentPanel.jsx";
import { useStore } from "../store.jsx";
import { endOf, needsAction } from "../lib/rules.js";
import { bookingRows, branchToday, breaksToday, LABELS, last7ByState, staffNow, stylistsTodayList, todayCounts } from "../lib/dashboard.js";
import WeekChart from "../components/WeekChart.jsx";
import PhotoThumb from "../components/PhotoThumb.jsx";
import { recentPhotos } from "../lib/photos.js";
import { fmtDate, fmtDateLong, rupees } from "../lib/time.js";
import { Avatar, Empty, Modal, StatePill } from "../components/ui.jsx";

// Dashboard for owner and branch managers. Layout after the developer's reference picture (2026-11-24):
// header chips + report button, four stat tiles with "See details", a tabbed bookings table, then a row of
// branch cards. Data: GET /api/bootstrap (only the user's branches) and the demo clock. No phone numbers.
// "Booked value" is never money received (governance rule K5).
const TABS = [
  { value: "upcoming", label: "Upcoming bookings" },
  { value: "today", label: "All today" },
  { value: "cancelled", label: "Cancelled bookings" },
];

export default function Dashboard() {
  const { db, user, myBranches, now, t, api } = useStore();
  const [open, setOpen] = useState(null);
  const [tab, setTab] = useState("upcoming");
  const [branchFilter, setBranchFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);
  const [photo, setPhoto] = useState(null); // the style photo shown large

  if (!now?.date) return <div className="grid min-h-full place-items-center p-8 text-sm text-muted">Loading…</div>;

  const ids = myBranches.map((b) => b.id);
  const tableIds = branchFilter === "all" ? ids : [branchFilter];
  const counts = todayCounts(db, ids, now);
  const staff = staffNow(db, ids, now);
  const rows = bookingRows(db, tableIds, now, tab);
  const na = needsAction(db, ids);
  const breaks = breaksToday(db, ids, now);
  const days = last7ByState(db, ids, now);
  const photos = recentPhotos(db, 6);
  const stylists = stylistsTodayList(db, ids, now);
  const who = user.role === "owner" ? "All branches" : myBranches.map((b) => b.name).join(", ");
  const name = (id) => db.branches.find((b) => b.id === id)?.name ?? id;
  const svc = (id) => db.services.find((s) => s.id === id)?.name ?? "";
  const firstName = (id) => (db.customers.find((c) => c.id === id)?.name ?? "Customer").split(" ")[0];

  const refresh = async () => {
    setRefreshing(true);
    await api.reload();
    setRefreshing(false);
  };

  return (
    <Shell title="Welcome to Dashboard" subtitle={`${fmtDateLong(now.date)} · ${who}`} showBranch={false}>
      {/* Chips + report button */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs shadow-sm"><LayoutGrid size={13} /> Overview</span>
        <button onClick={refresh} className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs shadow-sm hover:bg-panel" title="Load the latest data from the server">
          <CalendarCheck2 size={13} /> Last updated: {fmtDate(now.date)}, {t(now.time)}
          <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
        </button>
        <Link to="/summary" className="focus-ring ml-auto inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a4a]">
          <BarChart3 size={14} /> Weekly report
        </Link>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile icon={CalendarCheck2} tone="green" value={counts.bookingsToday} label={LABELS.bookingsToday}
          sub={`${counts.completed} completed · ${counts.stillToCome} still to come`} to="/day" />
        <Tile icon={Scissors} tone="orange" value={staff.working.length} label="Stylists working now"
          sub={`${staff.onBreak.length} on break · ${staff.absent.length} absent today`} to="/stylists" />
        <Tile icon={BellRing} tone="pink" value={counts.needsAction} label={LABELS.needsAction}
          sub={counts.needsAction ? "Bookings that can't happen as planned" : "Nothing to fix"} to="/needs-action" />
        <Tile icon={IndianRupee} tone="blue" value={rupees(counts.bookedValue)} label={LABELS.bookedValue}
          sub="Today, booked + completed" to="/summary" />
      </div>

      {/* Recent styles (PHO-1, demo with sample images only): near the top. Receptionists never receive photos. */}
      <section className="card mt-5 p-4 md:p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Recent styles</h2>
          <span className="text-xs text-muted">Finished styles added by stylists · only customers who agreed to photos</span>
        </div>
        {photos.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {photos.map((p) => (
              <li key={p.id} className="min-w-0 rounded-[1.25rem] bg-panel p-2">
                <PhotoThumb id={p.id} alt={`Style by ${p.stylist}, ${fmtDate(p.date)}`} className="aspect-square w-full" onClick={() => setPhoto(p)} />
                <div className="mt-2 px-1 text-xs">
                  <div className="truncate font-medium">{firstName(p.customer)} · {p.stylist}</div>
                  <div className="truncate text-muted">{fmtDate(p.date)} · {name(p.branch)}</div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="relative">
            {/* placeholder tiles so the space never looks empty */}
            <ul aria-hidden="true" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <li key={i} className={`${i === 2 ? "hidden sm:block" : i >= 3 ? "hidden xl:block" : ""} rounded-[1.25rem] border-2 border-dashed border-line p-2`}>
                  <div className="grid aspect-square place-items-center rounded-xl bg-panel/70 text-[#c9cbe0]"><ImageIcon size={26} /></div>
                  <div className="mt-2 h-2.5 w-3/4 rounded-full bg-panel" />
                  <div className="mt-1.5 h-2.5 w-1/2 rounded-full bg-panel" />
                </li>
              ))}
            </ul>
            <div className="absolute inset-0 grid place-items-center p-4">
              <div className="max-w-xs rounded-2xl bg-white/95 px-4 py-3 text-center shadow-sm ring-1 ring-line">
                <div className="flex items-center justify-center gap-2 text-sm font-medium"><Camera size={15} className="text-accent" /> No style photos yet</div>
                <p className="mt-0.5 text-xs text-muted">Stylists add them from their phone page.</p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Today: branch cards + every stylist on shift. Rows always fill the width (no blank column). */}
      <section className="card mt-5 p-4 md:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">{myBranches.length === 1 ? `${myBranches[0].name} today` : "Branches today"}</h2>
          <Link to="/day" className="focus-ring inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs hover:bg-panel">Open day view <ArrowRight size={13} /></Link>
        </div>
        <div className={myBranches.length === 1 ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" : "space-y-4"}>
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))]">
            {myBranches.map((b) => {
              const c = branchToday(db, b.id, now);
              return (
              <article key={b.id} className="min-w-0 rounded-[1.25rem] bg-panel p-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{b.name}</span>
                  <span className="text-xs text-muted">{b.area}</span>
                </div>
                {c.closure && <div className="mt-1.5 inline-block rounded-full bg-[#fff1f2] px-2 py-0.5 text-[11px] font-medium text-[#a1203a]">Closed today · {c.closure.label}</div>}
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-white px-2.5 py-1.5"><div className="label">Completed</div><div className="font-semibold">{c.completed}</div></div>
                  <div className="rounded-xl bg-white px-2.5 py-1.5"><div className="label">Still booked</div><div className="font-semibold">{c.stillBooked}</div></div>
                </div>
                <div className="mt-2 rounded-xl bg-white px-2.5 py-1.5 text-xs">
                  <div className="label">Next booking</div>
                  {c.next ? (
                    <button className="text-left hover:underline" onClick={() => setOpen(c.next.id)}>
                      {c.next.date !== now.date && `${fmtDate(c.next.date)} · `}{t(c.next.start)} · {c.next.stylist} · {svc(c.next.service)}
                    </button>
                  ) : <span className="text-muted">Nothing upcoming.</span>}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  {c.stylists.length ? c.stylists.map((s) => (
                    <span key={s.st} className={`rounded-full px-2 py-0.5 ${s.status === "working" ? "bg-[#e8f8ef] text-[#1d6f4d]" : s.status === "break" ? "bg-[#e4e5ee] text-[#5b5d78]" : s.status === "absent" ? "bg-[#fff1f2] text-[#a1203a]" : "bg-white text-muted"}`}>
                      {s.st}{s.status === "break" ? ` · break until ${t(s.breakUntil)}` : s.status === "absent" ? " · absent" : s.status === "off" ? " · off now" : ""}
                    </span>
                  )) : <span className="text-muted">Nobody on shift today.</span>}
                </div>
                {c.absences.length > 0 && (
                  <div className="mt-2 flex items-start gap-1.5 text-[11px] text-muted">
                    <UserMinus size={12} className="mt-0.5 shrink-0" />
                    <span>{c.absences.map((a) => `${a.stylist} absent${a.reason ? ` (${a.reason})` : ""}`).join(", ")}</span>
                  </div>
                )}
              </article>
              );
            })}
          </div>
          <div className="min-w-0">
            <h3 className="mb-2 text-sm font-semibold">Stylists today</h3>
            {stylists.length ? (
              <ul className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))]">
                {stylists.map((s) => (
                  <li key={s.stylist} className="min-w-0 rounded-[1.25rem] border border-line p-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={s.stylist} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold leading-tight">{s.stylist}</div>
                        <div className="truncate text-[11px] text-muted">{name(s.branch)}</div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${STATUS_TONE[s.status]}`}>
                        {s.status === "working" ? "Working" : s.status === "break" ? `Break until ${t(s.breakUntil)}` : s.status === "absent" ? "Absent" : "Off now"}
                      </span>
                    </div>
                    <dl className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-xl bg-panel px-2 py-1.5"><dt className="label">Today</dt><dd className="font-semibold">{s.bookingsToday} booking{s.bookingsToday === 1 ? "" : "s"}</dd></div>
                      <div className="col-span-2 min-w-0 rounded-xl bg-panel px-2 py-1.5">
                        <dt className="label">Next</dt>
                        <dd className="truncate font-medium">
                          {s.next ? <button className="hover:underline" onClick={() => setOpen(s.next.id)}>{s.next.date !== now.date && `${fmtDate(s.next.date)} · `}{t(s.next.start)} · {svc(s.next.service)}</button> : <span className="text-muted">Nothing upcoming</span>}
                        </dd>
                      </div>
                    </dl>
                    {s.photos > 0 && <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted"><Camera size={12} /> {s.photos} style photo{s.photos === 1 ? "" : "s"}</div>}
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-[1.25rem] bg-panel px-3 py-4 text-sm text-muted">Nobody is on shift today.</p>}
          </div>
        </div>
      </section>

      {/* Bookings table with tabs */}
      <section className="card mt-5 p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Bookings" className="flex flex-wrap gap-2">
            {TABS.map((x) => (
              <button key={x.value} role="tab" aria-selected={tab === x.value} onClick={() => setTab(x.value)}
                className={`focus-ring rounded-full px-4 py-2 text-xs font-medium transition ${tab === x.value ? "bg-ink text-white" : "border border-line bg-white hover:bg-panel"}`}>
                {x.label}
              </button>
            ))}
          </div>
          {ids.length > 1 && (
            <label className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs">
              <SlidersHorizontal size={13} />
              <span className="sr-only">Filter by branch</span>
              <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="bg-transparent outline-none">
                <option value="all">All branches</option>
                {myBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
          )}
        </div>

        {!rows.length ? (
          <div className="mt-4"><Empty title={tab === "cancelled" ? "No cancellations in the last 7 days." : tab === "today" ? "No bookings today." : "No upcoming bookings."} /></div>
        ) : (
          <>
            {/* Table (tablet and up) */}
            <div className="mt-4 hidden md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-panel text-xs text-muted">
                    <th className="rounded-l-2xl px-4 py-3 font-medium">Start time</th>
                    <th className="px-3 py-3 font-medium">Service</th>
                    <th className="px-3 py-3 font-medium">Ends</th>
                    <th className="px-3 py-3 font-medium">Customer</th>
                    <th className="px-3 py-3 font-medium">Stylist</th>
                    <th className="px-3 py-3 font-medium">Branch</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="rounded-r-2xl px-4 py-3 text-right font-medium">Manage</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x, i) => (
                    <tr key={x.id} className={i % 2 ? "bg-panel/60" : ""}>
                      <td className="rounded-l-2xl px-4 py-3">{x.date === now.date ? "Today" : fmtDate(x.date)} · {t(x.start)}</td>
                      <td className="px-3 py-3">{svc(x.service)}</td>
                      <td className="px-3 py-3">{t(endOf(db, x))}</td>
                      <td className="px-3 py-3">{firstName(x.customer)}</td>
                      <td className="px-3 py-3">{x.stylist}</td>
                      <td className="px-3 py-3">{name(x.branch)}</td>
                      <td className="px-3 py-3"><StatePill state={x.state} /></td>
                      <td className="rounded-r-2xl px-4 py-3 text-right">
                        <button onClick={() => setOpen(x.id)} aria-label={`Open booking at ${t(x.start)} for ${firstName(x.customer)}`}
                          className="focus-ring inline-grid h-8 w-8 place-items-center rounded-full bg-accent-soft text-accent hover:brightness-95">
                          <Eye size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Stacked rows (phone) */}
            <ul className="mt-4 space-y-2 md:hidden">
              {rows.map((x) => (
                <li key={x.id}>
                  <button onClick={() => setOpen(x.id)} className="focus-ring flex w-full items-center gap-3 rounded-2xl bg-panel px-3 py-2.5 text-left text-sm">
                    <span className="w-16 shrink-0 text-xs font-semibold">{x.date === now.date ? "Today" : fmtDate(x.date)}<br />{t(x.start)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{firstName(x.customer)} · {svc(x.service)}</span>
                      <span className="block truncate text-xs text-muted">{x.stylist} · {name(x.branch)}</span>
                    </span>
                    <StatePill state={x.state} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Graph: bookings per day, by what happened to them */}
      <section className="card mt-5 p-4 md:p-5">
        <h2 className="font-semibold">Bookings, last 7 days</h2>
        <p className="mb-3 text-xs text-muted">Counted by appointment date, ending today. Moved bookings are counted once, at their new time.</p>
        <WeekChart days={days} />
      </section>

      {/* Needs action · breaks */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card min-w-0 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">Needs action</h2>
            {na.length > 0 && <Link to="/needs-action" className="inline-flex items-center gap-1 text-xs text-accent hover:underline">See all <ArrowRight size={12} /></Link>}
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

        <section className="card min-w-0 p-4">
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

      </div>

      {photo && (
        <Modal title={`Style by ${photo.stylist}`} subtitle={`${firstName(photo.customer)} · ${fmtDate(photo.date)}${photo.time ? ` · ${t(photo.time)}` : ""} · ${name(photo.branch)}`} onClose={() => setPhoto(null)}>
          <PhotoThumb id={photo.id} alt={`Style by ${photo.stylist}, ${fmtDate(photo.date)}`} className="min-h-40 w-full !bg-transparent" large />
        </Modal>
      )}
      {open && <AppointmentPanel key={open} apptId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </Shell>
  );
}

const STATUS_TONE = {
  working: "bg-[#e8f8ef] text-[#1d6f4d]",
  break: "bg-[#e4e5ee] text-[#5b5d78]",
  absent: "bg-[#fff1f2] text-[#a1203a]",
  off: "bg-panel text-muted",
};

const TONES = {
  green: "bg-[#e3f7ec] text-[#1d8a5b]",
  orange: "bg-[#ffeedd] text-[#c4661f]",
  pink: "bg-[#ffe3ea] text-[#c23a5c]",
  blue: "bg-[#e3ecff] text-[#2f62d6]",
};

function Tile({ icon: Icon, tone, value, label, sub, to }) {
  return (
    <div className="card flex flex-col p-4">
      <div className="flex items-center gap-3">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${TONES[tone]}`}><Icon size={18} /></span>
        <div className="min-w-0">
          <div className="text-2xl font-semibold leading-tight">{value}</div>
          <div className="truncate text-xs text-muted">{label}</div>
        </div>
      </div>
      {sub && <div className="mt-2 text-[11px] text-muted">{sub}</div>}
      <Link to={to} className="focus-ring mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs text-muted hover:text-ink">
        See details <ArrowRight size={14} />
      </Link>
    </div>
  );
}
