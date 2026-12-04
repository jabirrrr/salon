import { useEffect, useState } from "react";
import Select from "../components/Select.jsx";
import { Link } from "react-router-dom";
import {
  ArrowRight, BarChart3, Camera, Star, Trophy, ImageIcon, BellRing, CalendarCheck2, Coffee, Eye, IndianRupee, LayoutGrid, PieChart, RefreshCw, Scissors,
  Sparkles, Store, UserMinus,
} from "lucide-react";
import Shell from "../components/Shell.jsx";
import AppointmentPanel from "../components/AppointmentPanel.jsx";
import { useStore } from "../store.jsx";
import { endOf, needsAction } from "../lib/rules.js";
import { bookingRows, branchPerformance, branchToday, breaksToday, LABELS, last7ByBranch, last7ByState, MIN_TO_RANK, outcomeTotals, staffNow, stylistsTodayList, todayCounts } from "../lib/dashboard.js";
import WeekChart, { OUTCOME_SERIES } from "../components/WeekChart.jsx";
import { branchColor } from "../lib/branchColors.js";
import PhotoThumb from "../components/PhotoThumb.jsx";
import { trendingStyles } from "../lib/photos.js";
import PhotoViewer from "../components/PhotoViewer.jsx";
import { fmtDate, fmtDateLong, rupees } from "../lib/time.js";
import { Avatar, Empty, StatePill, Tabs, tabCls } from "../components/ui.jsx";

// Dashboard for owner and branch managers. Restyle 2026-12-04: branch chips + report button, four compact summary
// cards, then today first (Needs action, breaks, the tabbed bookings table), then branches and stylists today, and the
// supporting metrics (branch ranking, 7-day charts, trending styles) last. Data: GET /api/bootstrap (only the user's branches) and the demo clock. No phone numbers.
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
  const [view, setView] = useState("all"); // "all" or one branch id: filters the whole page
  const [chartBy, setChartBy] = useState("outcome"); // "outcome" | "branch"
  const [refreshing, setRefreshing] = useState(false);
  const [photo, setPhoto] = useState(null); // the style photo shown large

  const name = (id) => db.branches.find((b) => b.id === id)?.name ?? id;
  if (!now?.date) return <div className="grid min-h-full place-items-center p-8 text-sm text-muted">Loading…</div>;

  const allIds = myBranches.map((b) => b.id);
  const many = allIds.length > 1;
  const ids = view === "all" || !allIds.includes(view) ? allIds : [view];
  const viewBranch = ids.length === 1 ? myBranches.find((b) => b.id === ids[0]) : null;
  const tableIds = ids;
  const perf = many ? branchPerformance(db, allIds, now) : [];
  const color = (id) => branchColor(id);
  const byBranch = many && ids.length > 1 && chartBy === "branch";
  const counts = todayCounts(db, ids, now);
  const staff = staffNow(db, ids, now);
  const rows = bookingRows(db, tableIds, now, tab);
  const na = needsAction(db, ids);
  const breaks = breaksToday(db, ids, now);
  const days = last7ByState(db, ids, now);
  const totals = outcomeTotals(days);
  const branchSeries = ids.map((id) => ({ key: id, label: name(id), color: color(id) }));
  const isOwner = user.role === "owner";   // photos are for the owner and the stylist only (PHO-3)
  const trending = isOwner ? trendingStyles(db, 6) : [];
  const stylists = stylistsTodayList(db, ids, now);
  const who = viewBranch ? `${viewBranch.name} · ${viewBranch.area}` : user.role === "owner" ? "All branches" : myBranches.map((b) => b.name).join(", ");
  const svc = (id) => db.services.find((s) => s.id === id)?.name ?? "";
  const firstName = (id) => (db.customers.find((c) => c.id === id)?.name ?? "Customer").split(" ")[0];

  const refresh = async () => {
    setRefreshing(true);
    await api.reload();
    setRefreshing(false);
  };

  return (
    <Shell title="Dashboard" subtitle={`${fmtDateLong(now.date)} · ${who}`} showBranch={false}
      actions={
        <Link to="/summary" className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-white shadow-[0_1px_2px_rgb(29_34_51/.12)] transition-colors hover:bg-accent-hover active:bg-accent-pressed md:min-h-10">
          <BarChart3 size={15} strokeWidth={1.75} aria-hidden="true" /> Weekly report
        </Link>
      }>
      {/* Branch chips (several branches only) + last updated + report button */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {many && myBranches.length > 6 ? (
          // up to 30 branches: a searchable picker instead of a row of chips
          <Select variant="pill" value={view === "all" ? "all" : ids[0]} onChange={setView} aria-label="Show branch" icon={LayoutGrid}
            options={[{ value: "all", label: "All branches" }, ...myBranches.map((b) => ({ value: b.id, label: b.name }))]} />
        ) : many ? (
          <Tabs wrap label="Show branch" value={view === "all" ? "all" : ids[0]} onChange={setView}
            tabs={[{ id: "all", name: "All branches" }, ...myBranches].map((b) => ({
              value: b.id,
              label: <>{b.id === "all" ? <LayoutGrid size={14} strokeWidth={1.75} aria-hidden="true" /> : <span className="h-2 w-2 rounded-full" style={{ background: color(b.id) }} aria-hidden="true" />}{b.name}</>,
            }))} />
        ) : null}
        <button onClick={refresh} className="focus-ring inline-flex min-h-11 md:min-h-10 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-xs text-muted transition-colors hover:bg-panel hover:text-ink" title="Load the latest data from the server" aria-label={`Last updated ${fmtDate(now.date)}, ${t(now.time)}. Load the latest data`}>
          <CalendarCheck2 size={14} strokeWidth={1.75} aria-hidden="true" /> <span className="sm:hidden">Updated {t(now.time)}</span><span className="hidden sm:inline">Last updated: {fmtDate(now.date)}, {t(now.time)}</span>
          <RefreshCw size={14} strokeWidth={1.75} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
        </button>
      </div>

      {/* Visual overview first (developer 2026-12-04: "the visual graphics on top"): summary cards, the charts and
          the branch ranking, then today's Needs action, bookings and breaks, then branches and stylists today. */}
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
        <Tile icon={CalendarCheck2} tone="bg-accent-soft text-accent-ink" value={counts.bookingsToday} label={LABELS.bookingsToday}
          sub={`${counts.completed} completed · ${counts.stillToCome} still to come`} to="/day" />
        <Tile icon={BellRing} tone={counts.needsAction > 0 ? "bg-danger-soft text-danger" : "bg-success-soft text-success"} alert={counts.needsAction > 0} value={counts.needsAction} label={LABELS.needsAction}
          sub={counts.needsAction ? "Bookings that can't happen as planned" : "Nothing to fix"} to="/needs-action" />
        <Tile icon={Scissors} tone="bg-success-soft text-success" value={staff.working.length} label="Stylists working now"
          sub={`${staff.onBreak.length} on break · ${staff.absent.length} absent today`} to="/stylists" />
        <Tile icon={IndianRupee} tone="bg-progress-soft text-progress" value={rupees(counts.bookedValue)} label={LABELS.bookedValue}
          sub="Today, booked + completed" to="/summary" />
      </div>

      {/* Graphs: bookings per day (by outcome or by branch) + how they ended */}
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="card min-w-0 p-4 md:p-5" aria-labelledby="wk-h">
          <SectionHead id="wk-h" icon={BarChart3} title={`Bookings, last 7 days${viewBranch && many ? ` · ${viewBranch.name}` : ""}`}
            sub="Counted by appointment date, ending today. Moved bookings are counted once, at their new time."
            right={many && ids.length > 1 && (
              <div role="radiogroup" aria-label="Colour the bars by" className="inline-flex rounded-full border border-line bg-surface p-1">
                {[["outcome", "By outcome"], ["branch", "By branch"]].map(([k, l]) => (
                  <button key={k} role="radio" aria-checked={chartBy === k} onClick={() => setChartBy(k)} className={tabCls(chartBy === k)}>{l}</button>
                ))}
              </div>
            )} />
          {byBranch
            ? <WeekChart key="branch" days={last7ByBranch(db, ids, now)} series={branchSeries} label="Bookings per day by branch, last 7 days" />
            : <WeekChart key="outcome" days={days} />}
        </section>
        <section className="card min-w-0 p-4 md:p-5" aria-labelledby="end-h">
          <SectionHead id="end-h" icon={PieChart} title="How bookings ended" sub={`Last 7 days${viewBranch && many ? ` · ${viewBranch.name}` : many ? " · all branches" : ""}`} />
          <Donut totals={totals} />
        </section>
      </div>

      {/* Which branch is doing well (owner / managers with more than one branch): always compares every branch */}
      {many && (
        <section className="card mt-5 p-4 md:p-5" aria-labelledby="perf-h">
          <SectionHead id="perf-h" icon={Trophy} title="Which branch is doing well"
            sub={`Last 7 days · ranked by share of bookings completed · fewer than ${MIN_TO_RANK} bookings is not ranked · click a branch to see only it`} />
          <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr))]">
            {perf.map((x) => {
              const v = VERDICT[x.verdict];
              const on = ids.length === 1 && ids[0] === x.branch;
              return (
                <li key={x.branch}>
                  <button onClick={() => setView(on ? "all" : x.branch)} aria-pressed={on}
                    className={`focus-ring flex h-full w-full flex-col gap-3 rounded-2xl p-4 text-left transition-colors ${on ? "bg-accent-soft ring-2 ring-accent" : `${v.card} hover:bg-panel-hover`}`}
                    title={on ? "Show all branches" : `Show only ${name(x.branch)}`}>
                    <div className="flex items-center gap-2">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface text-xs font-semibold">{x.rank ?? "–"}</span>
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color(x.branch) }} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate font-medium">{name(x.branch)}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${v.pill}`}>{v.label}</span>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs"><span className="text-muted">Completed</span><span className="font-medium">{x.completed} of {x.total}{x.total ? ` · ${x.donePct}%` : ""}</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-success-solid" style={{ width: `${x.donePct}%` }} /></div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-xl bg-surface/90 px-2 py-2"><div className="label">Bookings</div><div className="font-medium">{x.total}</div></div>
                      <div className="rounded-xl bg-surface/90 px-2 py-2"><div className="label">Lost</div><div className="font-medium">{x.lost}{x.total ? <span className="font-normal text-muted"> · {x.lostPct}%</span> : ""}</div></div>
                      <div className="rounded-xl bg-surface/90 px-2 py-2"><div className="label">Rating</div><div className="flex items-center gap-1 font-medium">{x.rating ? <><Star size={11} className="fill-warning-solid text-warning-solid" aria-hidden="true" />{x.rating.toFixed(1)}</> : <span className="font-normal text-muted">none</span>}</div></div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Today first: what needs fixing, the bookings themselves, and breaks. Phones: in that order. Tablet / laptop:
          Needs action and breaks side by side above the bookings. Wide screens: bookings left, the two cards right. */}
      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-[minmax(0,1fr)_380px] 2xl:gap-5">
        <section className="card min-w-0 p-4 md:p-5 lg:col-start-1 lg:row-start-1 2xl:col-start-2" aria-labelledby="na-h">
          <SectionHead id="na-h" icon={BellRing} tone={na.length ? "bg-danger-soft text-danger" : "bg-success-soft text-success"} title="Needs action"
            right={na.length > 0 && <Link to="/needs-action" className="focus-ring inline-flex min-h-11 md:min-h-10 items-center gap-1 rounded-md px-1 text-xs font-medium text-link hover:underline">See all <ArrowRight size={14} aria-hidden="true" /></Link>} />
          {na.length ? (
            <ul className="space-y-2">
              {na.slice(0, 3).map((n) => (
                <li key={n.appt.id}>
                  <button onClick={() => setOpen(n.appt.id)} className="focus-ring flex min-h-11 md:min-h-10 w-full items-start gap-3 rounded-xl border border-[#f6d7bd] bg-warning-soft px-3 py-2.5 text-left text-xs text-warning transition-opacity hover:opacity-90">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-warning-solid" aria-hidden="true" />
                    <span className="min-w-0"><span className="font-semibold">{fmtDate(n.appt.date)} {t(n.appt.start)} · {name(n.appt.branch)}</span> — {n.reason}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-xl bg-panel px-3 py-3 text-sm text-muted">Nothing needs action</p>}
        </section>

        {/* Bookings table with tabs */}
        <section className="card min-w-0 p-4 md:p-5 lg:col-span-2 lg:row-start-2 2xl:col-span-1 2xl:col-start-1 2xl:row-span-2 2xl:row-start-1" aria-label="Bookings">
          <div className="flex flex-wrap items-center gap-2">
            <Tabs wrap label="Bookings" tabs={TABS} value={tab} onChange={setTab} />
            {viewBranch && many && <span className="ml-auto inline-flex items-center gap-2 rounded-full bg-panel px-3 py-1 text-xs text-muted"><span className="h-2 w-2 rounded-full" style={{ background: color(viewBranch.id) }} aria-hidden="true" />{viewBranch.name} only</span>}
          </div>

          {!rows.length ? (
            <div className="mt-4"><Empty icon={CalendarCheck2} title={tab === "cancelled" ? "No cancellations in the last 7 days" : tab === "today" ? "No bookings today" : "No upcoming bookings"} /></div>
          ) : (
            <>
              {/* Table (tablet and up) */}
              <div className="scroll-thin mt-4 hidden overflow-x-auto rounded-xl border border-line md:block">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="h-10 bg-panel text-xs text-muted">
                      <th className="px-4 font-medium">Start time</th>
                      <th className="px-4 font-medium">Service</th>
                      <th className="px-4 font-medium">Ends</th>
                      <th className="px-4 font-medium">Customer</th>
                      <th className="px-4 font-medium">Stylist</th>
                      <th className="px-4 font-medium">Branch</th>
                      <th className="px-4 font-medium">Status</th>
                      <th className="px-4 text-right font-medium">Manage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((x) => (
                      <tr key={x.id} className="h-[52px] border-t border-line transition-colors hover:bg-panel/70">
                        <td className="whitespace-nowrap px-4 font-medium">{x.date === now.date ? "Today" : fmtDate(x.date)} · {t(x.start)}</td>
                        <td className="whitespace-nowrap px-4">{svc(x.service)}</td>
                        <td className="whitespace-nowrap px-4 text-muted">{t(endOf(db, x))}</td>
                        <td className="whitespace-nowrap px-4">{firstName(x.customer)}</td>
                        <td className="whitespace-nowrap px-4">{x.stylist}</td>
                        <td className="whitespace-nowrap px-4">
                          <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: color(x.branch) }} aria-hidden="true" />{name(x.branch)}</span>
                        </td>
                        <td className="whitespace-nowrap px-4"><StatePill state={x.state} /></td>
                        <td className="px-4 text-right">
                          <button onClick={() => setOpen(x.id)} aria-label={`Open booking at ${t(x.start)} for ${firstName(x.customer)}`}
                            className="focus-ring inline-grid h-11 w-11 md:h-10 md:w-10 place-items-center rounded-lg text-accent-ink transition-colors hover:bg-accent-soft">
                            <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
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
                    <button onClick={() => setOpen(x.id)} className="focus-ring flex min-h-14 w-full items-start gap-3 rounded-xl border border-line bg-surface px-3 py-3 text-left text-sm transition-colors hover:bg-panel">
                      <span className="w-[4.5rem] shrink-0 text-xs font-semibold leading-5">{x.date === now.date ? "Today" : fmtDate(x.date)}<br /><span className="font-medium text-muted">{t(x.start)}</span></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-semibold">{firstName(x.customer)}</span><StatePill state={x.state} /></span>
                        <span className="mt-0.5 block text-[13px]">{svc(x.service)}</span>
                        <span className="block text-xs text-muted">{x.stylist} · {name(x.branch)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="card min-w-0 p-4 md:p-5 lg:col-start-2 lg:row-start-1 2xl:row-start-2" aria-labelledby="br-h">
          <SectionHead id="br-h" icon={Coffee} title="Breaks today" />
          {breaks.length ? (
            <ul className="space-y-2">
              {breaks.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-panel px-3 py-2 text-xs">
                  <Avatar name={b.stylist} size="xs" />
                  <span className="font-medium">{b.stylist}</span>
                  <span className="text-muted">{t(b.start)}–{t(b.end)}</span>
                  {b.over && <span className="ml-auto rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">Over 90 min</span>}
                </li>
              ))}
            </ul>
          ) : <p className="rounded-xl bg-panel px-3 py-3 text-sm text-muted">No breaks reported today</p>}
        </section>
      </div>

      {/* Today: branch cards + every stylist on shift. Rows always fill the width (no blank column). */}
      <section className="card mt-5 p-4 md:p-5" aria-labelledby="today-h">
        <SectionHead id="today-h" icon={Store} title={viewBranch ? `${viewBranch.name} today` : "Branches today"}
          right={<Link to="/day" className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line px-3.5 text-xs font-medium transition-colors hover:bg-panel md:min-h-10">Open day view <ArrowRight size={14} aria-hidden="true" /></Link>} />
        <div className={ids.length === 1 ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" : "space-y-4"}>
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))]">
            {myBranches.filter((b) => ids.includes(b.id)).map((b) => {
              const c = branchToday(db, b.id, now);
              return (
              <article key={b.id} className="min-w-0 rounded-2xl bg-panel p-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: color(b.id) }} aria-hidden="true" />
                  <span className="font-medium">{b.name}</span>
                  <span className="text-xs text-muted">{b.area}</span>
                </div>
                {c.closure && <div className="mt-2 inline-block rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">Closed today · {c.closure.label}</div>}
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-baseline justify-between gap-2 rounded-xl bg-surface px-3 py-1.5 sm:block sm:py-2"><div className="label">Completed</div><div className="font-semibold">{c.completed}</div></div>
                  <div className="flex items-baseline justify-between gap-2 rounded-xl bg-surface px-3 py-1.5 sm:block sm:py-2"><div className="label">Still booked</div><div className="font-semibold">{c.stillBooked}</div></div>
                </div>
                <div className="mt-2 rounded-xl bg-surface px-3 py-2 text-xs">
                  <div className="label">Next booking</div>
                  {c.next ? (
                    <button className="focus-ring -mx-1 block min-h-11 w-full rounded-md px-1 py-1 text-left font-medium hover:underline md:min-h-10" onClick={() => setOpen(c.next.id)}>
                      {c.next.date !== now.date && `${fmtDate(c.next.date)} · `}{t(c.next.start)} · {c.next.stylist} · {svc(c.next.service)}
                    </button>
                  ) : <span className="text-muted">Nothing upcoming</span>}
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {c.stylists.length ? c.stylists.map((s) => (
                    <span key={s.st} className={`rounded-full px-2 py-0.5 ${s.status === "working" ? "bg-success-soft text-success" : s.status === "break" ? "bg-neutral-soft text-neutral" : s.status === "absent" ? "bg-danger-soft text-danger" : "bg-surface text-muted"}`}>
                      {s.st}{s.status === "break" ? ` · break until ${t(s.breakUntil)}` : s.status === "absent" ? " · absent" : s.status === "off" ? " · off now" : ""}
                    </span>
                  )) : <span className="text-muted">Nobody on shift today</span>}
                </div>
                {c.absences.length > 0 && (
                  <div className="mt-2 flex items-start gap-2 text-xs text-muted">
                    <UserMinus size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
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
                  <li key={s.stylist} className="min-w-0 rounded-2xl border border-line p-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.stylist} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium leading-tight">{s.stylist}</div>
                        <div className="truncate text-xs text-muted">{name(s.branch)}</div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${STATUS_TONE[s.status]}`}>
                        {s.status === "working" ? "Working" : s.status === "break" ? `Break until ${t(s.breakUntil)}` : s.status === "absent" ? "Absent" : "Off now"}
                      </span>
                    </div>
                    <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-xl bg-panel px-2 py-2"><dt className="label">Today</dt><dd className="font-medium">{s.bookingsToday} booking{s.bookingsToday === 1 ? "" : "s"}</dd></div>
                      <div className="col-span-2 min-w-0 rounded-xl bg-panel px-2 py-2">
                        <dt className="label">Next</dt>
                        <dd className="truncate font-medium">
                          {s.next ? <button className="focus-ring -mx-1 min-h-11 max-w-full truncate rounded-md px-1 py-1 text-left hover:underline md:min-h-10" onClick={() => setOpen(s.next.id)}>{s.next.date !== now.date && `${fmtDate(s.next.date)} · `}{t(s.next.start)} · {svc(s.next.service)}</button> : <span className="text-muted">Nothing upcoming</span>}
                        </dd>
                      </div>
                    </dl>
                    {isOwner && s.photos > 0 && <div className="mt-2 flex items-center gap-2 text-xs text-muted"><Camera size={14} strokeWidth={1.75} aria-hidden="true" /> {s.photos} style photo{s.photos === 1 ? "" : "s"}</div>}
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-2xl bg-panel px-3 py-4 text-sm text-muted">Nobody is on shift today</p>}
          </div>
        </div>
      </section>

      {/* Trending styles (owner only; demo with sample images only): the styles stylists pick most in their notes, at the bottom. */}
      {isOwner && (
        <section className="card mt-5 p-4 md:p-5" aria-labelledby="trend-h">
          <SectionHead id="trend-h" icon={Sparkles} title="Trending styles" sub="Most-picked styles in customers' style notes" />
          {trending.length ? (
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {trending.map((x, i) => (
                <li key={x.id} className="min-w-0 rounded-2xl bg-panel p-2">
                  {x.photo ? (
                    <PhotoThumb id={x.photo.id} alt={`${x.label}, photo by ${x.photo.stylist}`} className="aspect-square w-full" onClick={() => setPhoto(x.photo)} />
                  ) : (
                    <div className="grid aspect-square place-items-center rounded-xl bg-surface text-subtle"><ImageIcon size={26} strokeWidth={1.5} aria-hidden="true" /></div>
                  )}
                  <div className="mt-2 px-1 text-xs">
                    <div className="truncate font-medium">{i + 1}. {x.label}</div>
                    <div className="truncate text-muted">{x.count} customer{x.count === 1 ? "" : "s"}{x.photo ? "" : " · no photo yet"}</div>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded-2xl bg-panel px-3 py-4 text-sm text-muted">No trending styles yet. They appear when stylists pick styles in customers' style notes.</p>
          )}
        </section>
      )}

      {photo && (
        <PhotoViewer photos={[photo]} title={`Style by ${photo.stylist}`}
          caption={(p) => `Style by ${p.stylist} · ${firstName(p.customer)} · ${fmtDate(p.date)}${p.time ? ` · ${t(p.time)}` : ""} · ${name(p.branch)}`}
          onClose={() => setPhoto(null)} />
      )}
      {open && <AppointmentPanel key={open} apptId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </Shell>
  );
}

const STATUS_TONE = {
  working: "bg-success-soft text-success",
  break: "bg-neutral-soft text-neutral",
  absent: "bg-danger-soft text-danger",
  off: "bg-panel text-muted",
};

// Section header: a small icon chip, the title (16px semibold), an optional line under it, and actions on the right.
function SectionHead({ id, icon: Icon, tone = "", title, sub, right }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
      <div className="flex min-w-0 items-start gap-3">
        <span className={`icon-chip icon-chip-sm ${tone}`}><Icon size={16} strokeWidth={1.75} aria-hidden="true" /></span>
        <div className="min-w-0">
          <h2 id={id} className="t-card">{title}</h2>
          {sub && <p className="text-xs text-muted">{sub}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

// Compact summary card: a soft icon chip, the label, the number, and one line of context. The whole card is a link.
function Tile({ icon: Icon, tone, alert = false, value, label, sub, to }) {
  return (
    <Link to={to} className="card focus-ring group flex min-w-0 flex-col gap-3 p-3.5 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-md sm:flex-row sm:items-start sm:p-5">
      <span className={`icon-chip ${tone}`}><Icon size={20} strokeWidth={1.75} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2 text-[13px] leading-5 text-muted">
          <span className="min-w-0 flex-1">{label}</span>
          <ArrowRight size={16} className="hidden shrink-0 text-subtle transition-colors group-hover:text-accent-ink sm:block" aria-hidden="true" />
        </div>
        <div className={`t-kpi ${alert ? "text-danger" : ""}`}>{value}</div>
        {sub && <div className="text-xs text-muted">{sub}</div>}
      </div>
    </Link>
  );
}

const VERDICT = {
  good: { label: "Doing well", pill: "bg-success-soft text-success", card: "bg-panel" },
  steady: { label: "Steady", pill: "bg-info-soft text-info", card: "bg-panel" },
  attention: { label: "Needs attention", pill: "bg-warning-soft text-warning", card: "bg-panel" },
  few: { label: "Too few to rank", pill: "bg-neutral-soft text-neutral", card: "bg-panel" },
};

// Donut: how the bookings of the last 7 days ended. Rounded segments with a surface gap draw in one after
// another; hovering or focusing a segment or a legend row lifts it, dims the rest and shows its share in the
// centre. The legend names every outcome with its count, share and a thin bar, so colour is never the only cue.
function Donut({ totals }) {
  const parts = OUTCOME_SERIES.map((x) => ({ ...x, value: totals[x.key] ?? 0 }));
  const sum = parts.reduce((s, x) => s + x.value, 0);
  const [active, setActive] = useState(null);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const SIZE = 200, CX = SIZE / 2, R = 76, W = 20, C = 2 * Math.PI * R;
  const shown = parts.filter((x) => x.value > 0);
  const GAP = shown.length > 1 ? 6 : 0; // surface gap between the rounded ends, in px along the ring
  const pct = (v) => (sum ? Math.round((v / sum) * 100) : 0);
  const lead = active ? parts.find((x) => x.key === active) : parts.find((x) => x.key === "completed");
  let acc = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
      <div className="relative shrink-0">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} role="img" className="block"
          aria-label={`${sum} bookings: ${parts.map((x) => `${x.value} ${x.label}`).join(", ")}`}>
          <circle cx={CX} cy={CX} r={R} fill="none" stroke="#f4f5fa" strokeWidth={W} />
          <circle cx={CX} cy={CX} r={R - W / 2 - 6} fill="none" stroke="#e4e8f0" strokeWidth="1" />
          {sum > 0 && shown.map((x, i) => {
            const len = (x.value / sum) * C;
            // round caps add W/2 at each end, so the dash is shorter by W plus the gap; tiny shares become a dot
            const dash = shown.length > 1 ? Math.max(0.01, len - W - GAP) : C;
            const start = acc + (shown.length > 1 ? W / 2 + GAP / 2 : 0);
            acc += len;
            const dim = active && active !== x.key;
            return (
              <circle key={x.key} cx={CX} cy={CX} r={R} fill="none" stroke={x.color}
                strokeWidth={active === x.key ? W + 6 : W} strokeLinecap={shown.length > 1 ? "round" : "butt"}
                strokeDasharray={`${drawn ? dash : 0} ${C}`} strokeDashoffset={-start}
                transform={`rotate(-90 ${CX} ${CX})`}
                style={{ opacity: dim ? 0.3 : 1, transition: `stroke-dasharray .7s cubic-bezier(.2,.8,.2,1) ${i * 120}ms, opacity .16s, stroke-width .16s` }}
                onMouseEnter={() => setActive(x.key)} onMouseLeave={() => setActive(null)} />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center" aria-live="polite">
          <div>
            <div className="t-kpi">{sum ? `${pct(lead.value)}%` : "–"}</div>
            <div className="flex items-center justify-center gap-2 text-xs text-muted">
              <span className="h-2 w-2 rounded-full" style={{ background: lead.color }} aria-hidden="true" />
              {lead.label.toLowerCase()}
            </div>
            <div className="mt-1 text-xs text-subtle">{active ? `${lead.value} of ${sum}` : `of ${sum} bookings`}</div>
          </div>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1">
        {parts.map((x) => (
          <li key={x.key}>
            <button type="button" onMouseEnter={() => setActive(x.key)} onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(x.key)} onBlur={() => setActive(null)}
              className={`focus-ring w-full rounded-lg px-3 py-2 text-left transition-colors ${active === x.key ? "bg-panel" : "hover:bg-panel"}`}>
              <div className="flex items-center gap-2 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: x.color }} aria-hidden="true" />
                <span className="text-muted">{x.label}</span>
                <span className="ml-auto font-medium">{x.value}</span>
                <span className="w-10 text-right text-xs text-muted">{pct(x.value)}%</span>
              </div>
              <div className="ml-4.5 mt-2 h-1 overflow-hidden rounded-full bg-panel">
                <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${drawn ? pct(x.value) : 0}%`, background: x.color }} />
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
