import { useEffect, useState } from "react";
import Select from "../components/Select.jsx";
import { Link } from "react-router-dom";
import {
  ArrowRight, BarChart3, Camera, Star, Trophy, ImageIcon, BellRing, CalendarCheck2, Coffee, Eye, IndianRupee, Wallet, LayoutGrid, RefreshCw, Scissors, UserMinus,
} from "lucide-react";
import { AppSkeleton } from "../components/Skeleton.jsx";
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
import { Avatar, Empty, StatePill } from "../components/ui.jsx";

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
  const [view, setView] = useState("all"); // "all" or one branch id: filters the whole page
  const [chartBy, setChartBy] = useState("outcome"); // "outcome" | "branch"
  const [refreshing, setRefreshing] = useState(false);
  const [photo, setPhoto] = useState(null); // the style photo shown large

  const name = (id) => db.branches.find((b) => b.id === id)?.name ?? id;
  if (!now?.date) return <AppSkeleton path="/dashboard" />;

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
  const nextText = (x) => `${x.date !== now.date ? `${fmtDate(x.date)} · ` : ""}${t(x.start)} · ${svc(x.service)}`;

  const refresh = async () => {
    setRefreshing(true);
    await api.reload();
    setRefreshing(false);
  };

  // "Weekly report" sits in the page header, next to the title (UI audit 2026-12-05: it was alone on a toolbar row)
  const report = (
    <Link to="/summary" className="focus-ring touch-hit inline-flex min-h-9 items-center gap-2 rounded-full bg-accent px-4 py-2 text-xs font-medium text-white shadow-btn transition-[background-color,box-shadow,transform] hover:-translate-y-px hover:bg-accent-hover hover:shadow-btn-hover lift-on-hover">
      <BarChart3 size={14} /> Weekly report
    </Link>
  );

  return (
    <Shell title="Dashboard" subtitle={`${fmtDateLong(now.date)} · ${who}`} showBranch={false} actions={report}>
      {/* Branch chips + last updated */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {many && myBranches.length > 6 ? (
          // up to 30 branches: a searchable picker instead of a row of chips
          <Select variant="pill" value={view === "all" ? "all" : ids[0]} onChange={setView} aria-label="Show branch" icon={LayoutGrid}
            options={[{ value: "all", label: "All branches" }, ...myBranches.map((b) => ({ value: b.id, label: b.name }))]} />
        ) : many ? (
          <div role="tablist" aria-label="Show branch" className="no-scrollbar flex w-full gap-1 overflow-x-auto rounded-3xl bg-white/70 p-1 sm:w-auto sm:flex-wrap sm:overflow-visible">
            {[{ id: "all", name: "All branches" }, ...myBranches].map((b) => {
              const on = (view === "all" ? "all" : ids[0]) === b.id;
              // The button is 44px tall (it takes the row's 4px padding above and below) so it is easy to tap; the
              // chip you see inside it stays 36px. The row scrolls sideways on phones, so no tap area may stick out.
              return (
                <button key={b.id} role="tab" aria-selected={on} onClick={() => setView(b.id)}
                  className="group -my-1 flex min-h-11 shrink-0 items-center rounded-full py-1 outline-none">
                  <span className={`inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-link sm:px-4 ${on ? "bg-ink text-white shadow-btn" : "text-muted group-hover:bg-white group-hover:text-ink"}`}>
                    {b.id === "all" ? <LayoutGrid size={14} aria-hidden="true" /> : <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ background: color(b.id) }} aria-hidden="true" />}
                    {b.name}
                  </span>
                </button>
              );
            })}
          </div>
        ) : <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs shadow-sm"><LayoutGrid size={14} /> Overview</span>}
        <button onClick={refresh} className="focus-ring touch-hit inline-flex min-h-9 items-center gap-2 rounded-full bg-white px-3 py-2 text-xs border border-line hover:bg-panel" title="Load the latest data from the server" aria-label={`Last updated ${fmtDate(now.date)}, ${t(now.time)}. Load the latest data`}>
          <CalendarCheck2 size={14} aria-hidden="true" /> <span className="sm:hidden">Updated {t(now.time)}</span><span className="hidden sm:inline">Last updated: {fmtDate(now.date)}, {t(now.time)}</span>
          <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Stat tiles. Each tile spans three rows of the parent grid (label, number, note), so the numbers of
          tiles side by side stay on one line even when one label wraps to two lines on a phone. */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <Tile icon={CalendarCheck2} value={counts.bookingsToday} label={LABELS.bookingsToday}
          sub={`${counts.completed} completed · ${counts.stillToCome} still to come`} to="/day" />
        <Tile icon={Scissors} value={staff.working.length} label="Stylists working now"
          sub={`${staff.onBreak.length} on break · ${staff.absent.length} absent today`} to="/stylists" />
        <Tile icon={BellRing} alert={counts.needsAction > 0} value={counts.needsAction} label={LABELS.needsAction}
          sub={counts.needsAction ? "Bookings that can't happen as planned" : "Nothing to fix"} to="/needs-action" />
        <Tile icon={IndianRupee} value={rupees(counts.bookedValue)} label={LABELS.bookedValue}
          sub="Today, booked + completed" to="/summary" />
        {/* 019 (PAY-1): money actually recorded today. Phones and tablets: across the full width under the 2 × 2 tiles */}
        <Tile icon={Wallet} value={rupees(counts.collected)} label={LABELS.collected} className="col-span-2 xl:col-span-1"
          sub={counts.paidCount ? `Online ${rupees(counts.collectedOnline)} · at the desk ${rupees(counts.collectedDesk)}` : "No payments recorded yet"} to="/day" />
      </div>

      {/* Charts right under the tiles (developer 2026-12-04: "the visual graphics on top") */}
      {/* Graphs: bookings per day (by outcome or by branch) + how they ended */}
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="card min-w-0 p-4 md:p-5">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-medium">Bookings, last 7 days{viewBranch && many ? ` · ${viewBranch.name}` : ""}</h2>
            {many && ids.length > 1 && (
              <div role="radiogroup" aria-label="Colour the bars by" className="inline-flex rounded-full bg-panel p-0.5 text-xs">
                {[["outcome", "By outcome"], ["branch", "By branch"]].map(([k, l]) => (
                  <button key={k} role="radio" aria-checked={chartBy === k} onClick={() => setChartBy(k)}
                    className={`focus-ring min-h-8 rounded-full px-3 font-medium ${TAP_Y} ${chartBy === k ? "bg-ink text-white shadow-btn" : "text-muted hover:text-ink"}`}>{l}</button>
                ))}
              </div>
            )}
          </div>
          <p className="mb-3 text-xs text-muted">Counted by appointment date, ending today. Moved bookings are counted once, at their new time.</p>
          {byBranch
            ? <WeekChart key="branch" days={last7ByBranch(db, ids, now)} series={branchSeries} label="Bookings per day by branch, last 7 days" />
            : <WeekChart key="outcome" days={days} />}
        </section>
        <section className="card min-w-0 p-4 md:p-5">
          <h2 className="text-base font-medium">How bookings ended</h2>
          <p className="mb-3 text-xs text-muted">Last 7 days{viewBranch && many ? ` · ${viewBranch.name}` : many ? " · all branches" : ""}</p>
          <Donut totals={totals} />
        </section>
      </div>

      {/* Which branch is doing well (owner / managers with more than one branch): always compares every branch */}
      {many && (
        <section className="card mt-5 p-4 md:p-5" aria-labelledby="perf-h">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="perf-h" className="flex items-center gap-2 text-base font-medium"><Trophy size={16} className="text-muted" aria-hidden="true" /> Which branch is doing well</h2>
            <span className="text-xs text-muted">Last 7 days · ranked by share of bookings completed · fewer than {MIN_TO_RANK} bookings is not ranked · click a branch to see only it</span>
          </div>
          <ul className={BRANCH_GRID}>
            {perf.map((x) => {
              const v = VERDICT[x.verdict];
              const on = ids.length === 1 && ids[0] === x.branch;
              return (
                <li key={x.branch}>
                  <button onClick={() => setView(on ? "all" : x.branch)} aria-pressed={on}
                    className={`focus-ring flex h-full w-full flex-col gap-3 rounded-2xl p-4 text-left shadow-xs transition-[background-color,box-shadow] hover:shadow-md ${v.card} ${on ? "ring-2 ring-ink" : "hover:bg-panel-hover"}`}
                    title={on ? "Show all branches" : `Show only ${name(x.branch)}`}>
                    {/* the full branch name, with the verdict on its own line under it (it used to squeeze the name to "Pallavar…") */}
                    <div className="flex items-start gap-2">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-xs font-medium">{x.rank ?? "–"}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color(x.branch) }} aria-hidden="true" />
                          <span className="min-w-0 break-words font-medium leading-7">{name(x.branch)}</span>
                        </div>
                        <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${v.pill}`}>{v.label}</span>
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between gap-2 text-xs"><span className="text-muted">Completed</span><span className="font-medium">{x.completed} of {x.total}{x.total ? ` · ${x.donePct}%` : ""}</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-success-solid" style={{ width: `${x.donePct}%` }} /></div>
                    </div>
                    {/* three equal boxes, each at least as wide as its words, so "Bookings" never spills out of a narrow card */}
                    <div className="grid grid-cols-[repeat(3,minmax(min-content,1fr))] gap-1.5 text-xs">
                      <div className="rounded-xl bg-white/80 px-1.5 py-2"><div className="label">Bookings</div><div className="font-medium">{x.total}</div></div>
                      <div className="rounded-xl bg-white/80 px-1.5 py-2"><div className="label">Lost</div><div className="font-medium">{x.lost}{x.total ? <span className="whitespace-nowrap font-normal text-muted"> · {x.lostPct}%</span> : ""}</div></div>
                      <div className="rounded-xl bg-white/80 px-1.5 py-2"><div className="label">Rating</div><div className="flex items-center gap-1 font-medium">{x.rating ? <><Star size={11} className="fill-warning-solid text-warning-solid" aria-hidden="true" />{x.rating.toFixed(1)}</> : <span className="font-normal text-muted">none</span>}</div></div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Today: branch cards + every stylist on shift. Rows always fill the width (no blank column). */}
      <section className="card mt-5 p-4 md:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-medium">{viewBranch ? `${viewBranch.name} today` : "Branches today"}</h2>
          <Link to="/day" className="focus-ring touch-hit inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs hover:bg-panel">Open day view <ArrowRight size={14} /></Link>
        </div>
        <div className={ids.length === 1 ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" : "space-y-4"}>
          <div className={BRANCH_GRID}>
            {myBranches.filter((b) => ids.includes(b.id)).map((b) => {
              const c = branchToday(db, b.id, now);
              return (
              <article key={b.id} className="min-w-0 rounded-2xl bg-panel p-3">
                <div className="flex flex-wrap items-center gap-x-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: color(b.id) }} aria-hidden="true" />
                  <span className="font-medium">{b.name}</span>
                  <span className="text-xs text-muted">{b.area}</span>
                </div>
                {c.closure && <div className="mt-2 inline-block rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">Closed today · {c.closure.label}</div>}
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-baseline justify-between gap-2 rounded-xl bg-white px-3 py-1.5 sm:block sm:px-2.5 sm:py-2"><div className="label">Completed</div><div className="font-medium">{c.completed}</div></div>
                  <div className="flex items-baseline justify-between gap-2 rounded-xl bg-white px-3 py-1.5 sm:block sm:px-2.5 sm:py-2"><div className="label whitespace-nowrap">Still booked</div><div className="font-medium">{c.stillBooked}</div></div>
                </div>
                <div className="mt-2 rounded-xl bg-white px-3 py-2 text-xs">
                  <div className="label">Next booking</div>
                  {c.next ? (
                    <button className="focus-ring touch-hit -mx-1 -my-1 block min-h-8 rounded-md px-1 py-1 text-left hover:underline" onClick={() => setOpen(c.next.id)}>
                      {c.next.date !== now.date && `${fmtDate(c.next.date)} · `}{t(c.next.start)} · {c.next.stylist} · {svc(c.next.service)}
                    </button>
                  ) : <span className="text-muted">Nothing upcoming</span>}
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {c.stylists.length ? c.stylists.map((s) => (
                    <span key={s.st} className={`rounded-full px-2 py-0.5 ${s.status === "working" ? "bg-success-soft text-success" : s.status === "break" ? "bg-neutral-soft text-neutral" : s.status === "absent" ? "bg-danger-soft text-danger" : "bg-white text-muted"}`}>
                      {s.st}{s.status === "break" ? ` · break until ${t(s.breakUntil)}` : s.status === "absent" ? " · absent" : s.status === "off" ? " · off now" : ""}
                    </span>
                  )) : <span className="text-muted">Nobody on shift today</span>}
                </div>
                {c.absences.length > 0 && (
                  <div className="mt-2 flex items-start gap-2 text-xs text-muted">
                    <UserMinus size={14} className="mt-0.5 shrink-0" />
                    <span>{c.absences.map((a) => `${a.stylist} absent${a.reason ? ` (${a.reason})` : ""}`).join(", ")}</span>
                  </div>
                )}
              </article>
              );
            })}
          </div>
          <div className="min-w-0">
            <h3 className="mb-2 text-sm font-medium">Stylists today</h3>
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
                    {/* "Today" is as wide as "3 bookings" on one line; "Next" takes the rest and wraps to two lines at most */}
                    <dl className="mt-3 grid grid-cols-[minmax(5.25rem,auto)_minmax(0,1fr)] gap-2 text-xs">
                      <div className="rounded-xl bg-panel px-2 py-2"><dt className="label">Today</dt><dd className="whitespace-nowrap font-medium">{s.bookingsToday} booking{s.bookingsToday === 1 ? "" : "s"}</dd></div>
                      <div className="min-w-0 rounded-xl bg-panel px-2 py-2">
                        <dt className="label">Next</dt>
                        <dd className="min-w-0 font-medium">
                          {s.next ? (
                            <button className="focus-ring touch-hit -mx-1 -my-1 block min-h-8 max-w-[calc(100%+0.5rem)] rounded-md px-1 py-1 text-left hover:underline" onClick={() => setOpen(s.next.id)} title={nextText(s.next)}>
                              <span className="line-clamp-2 break-words">{nextText(s.next)}</span>
                            </button>
                          ) : <span className="text-muted">Nothing upcoming</span>}
                        </dd>
                      </div>
                    </dl>
                    {isOwner && s.photos > 0 && <div className="mt-2 flex items-center gap-2 text-xs text-muted"><Camera size={14} /> {s.photos} style photo{s.photos === 1 ? "" : "s"}</div>}
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-2xl bg-panel px-3 py-4 text-sm text-muted">Nobody is on shift today</p>}
          </div>
        </div>
      </section>

      {/* Bookings table with tabs. The table shows only where the card is at least 800px wide (a container query, so
          it follows the real room: sidebar open or not). Narrower, the stacked rows show instead; on tablets the
          table used to scroll sideways and hide Status and Manage. */}
      <section className="card @container mt-5 p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Bookings" className="flex flex-wrap gap-2">
            {TABS.map((x) => (
              <button key={x.value} role="tab" aria-selected={tab === x.value} onClick={() => setTab(x.value)}
                className={`focus-ring touch-hit min-h-11 rounded-full px-4 py-2 text-xs font-medium transition md:min-h-0 ${tab === x.value ? "bg-accent text-white shadow-btn" : "border border-line bg-white hover:bg-panel"}`}>
                {x.label}
              </button>
            ))}
          </div>
          {viewBranch && many && <span className="ml-auto inline-flex items-center gap-2 rounded-full bg-panel px-3 py-1 text-xs text-muted"><span className="h-2 w-2 rounded-full" style={{ background: color(viewBranch.id) }} aria-hidden="true" />{viewBranch.name} only</span>}
        </div>

        {!rows.length ? (
          <div className="mt-4"><Empty title={tab === "cancelled" ? "No cancellations in the last 7 days" : tab === "today" ? "No bookings today" : "No upcoming bookings"} /></div>
        ) : (
          <>
            {/* Table (wide cards) */}
            <div className="scroll-thin mt-4 hidden overflow-x-auto @min-[50rem]:block">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="h-11 border-b border-line text-sm text-muted">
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
                  {rows.map((x, i) => (
                    <tr key={x.id} className="h-[52px] border-b border-line transition-colors last:border-0 hover:bg-panel">
                      <td className="whitespace-nowrap px-4">{x.date === now.date ? "Today" : fmtDate(x.date)} · {t(x.start)}</td>
                      <td className="whitespace-nowrap px-4">{svc(x.service)}</td>
                      <td className="whitespace-nowrap px-4">{t(endOf(db, x))}</td>
                      <td className="whitespace-nowrap px-4">{firstName(x.customer)}</td>
                      <td className="whitespace-nowrap px-4">{x.stylist}</td>
                      <td className="whitespace-nowrap px-4">{name(x.branch)}</td>
                      <td className="whitespace-nowrap px-4"><StatePill state={x.state} /></td>
                      <td className="px-4 text-right">
                        <button onClick={() => setOpen(x.id)} aria-label={`Open booking at ${t(x.start)} for ${firstName(x.customer)}`}
                          className="focus-ring touch-hit inline-grid h-8 w-8 place-items-center rounded-lg bg-accent-soft text-accent hover:opacity-90">
                          <Eye size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Stacked rows (phones, tablets, narrow laptop windows) */}
            <ul className="mt-4 space-y-2 @min-[50rem]:hidden">
              {rows.map((x) => (
                <li key={x.id}>
                  <button onClick={() => setOpen(x.id)} className="focus-ring flex w-full items-center gap-3 rounded-2xl bg-panel px-3 py-3 text-left text-sm">
                    <span className="w-16 shrink-0 text-xs font-medium">{x.date === now.date ? "Today" : fmtDate(x.date)}<br />{t(x.start)}</span>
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

      {/* Needs action · breaks */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card min-w-0 p-4 md:p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-medium">Needs action</h2>
            {/* 28px tall (44px to tap on phones) but takes no more height than the title, so both cards' titles line up */}
            {na.length > 0 && <Link to="/needs-action" className="focus-ring touch-hit -my-2 inline-flex min-h-11 items-center gap-1 rounded-md text-xs text-link hover:underline md:-my-1 md:min-h-7">See all <ArrowRight size={14} /></Link>}
          </div>
          {na.length ? (
            <ul className="space-y-2">
              {na.slice(0, 3).map((n) => (
                <li key={n.appt.id}>
                  <button onClick={() => setOpen(n.appt.id)} className="focus-ring touch-hit w-full rounded-2xl bg-warning-soft px-3 py-2 text-left text-xs text-warning hover:opacity-90">
                    <span className="font-medium">{fmtDate(n.appt.date)} {t(n.appt.start)} · {name(n.appt.branch)}</span> — {n.reason}
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">Nothing needs action</p>}
        </section>

        <section className="card min-w-0 p-4 md:p-5">
          <h2 className="mb-2 flex items-center gap-2 text-base font-medium"><Coffee size={16} /> Breaks today</h2>
          {breaks.length ? (
            <ul className="space-y-2">
              {breaks.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-panel px-3 py-2 text-xs">
                  <Avatar name={b.stylist} size="xs" />
                  <span className="font-medium">{b.stylist}</span>
                  <span>{t(b.start)}–{t(b.end)}</span>
                  {b.over && <span className="ml-auto rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">Over 90 min</span>}
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">No breaks reported today</p>}
        </section>

      </div>

      {/* Trending styles (owner only; demo with sample images only): the styles stylists pick most in their notes, at the bottom. */}
      {isOwner && (
        <section className="card mt-5 p-4 md:p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-medium">Trending styles</h2>
            <span className="text-xs text-muted">Most-picked styles in customers' style notes</span>
          </div>
          {trending.length ? (
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {trending.map((x, i) => (
                <li key={x.id} className="min-w-0 rounded-2xl bg-panel p-2">
                  {x.photo ? (
                    <PhotoThumb id={x.photo.id} alt={`${x.label}, photo by ${x.photo.stylist}`} className="aspect-square w-full" onClick={() => setPhoto(x.photo)} />
                  ) : (
                    <div className="grid aspect-square place-items-center rounded-xl bg-white text-subtle"><ImageIcon size={26} aria-hidden="true" /></div>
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

// Tap area for small controls that touch a neighbour (the two chart switches): 8px more above and below on
// touch screens, so 32px becomes 48px. Not sideways like touch-hit, which would take taps meant for the neighbour.
const TAP_Y = "relative pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-2 pointer-coarse:after:content-['']";

// Branch cards ("Which branch is doing well", "Branches today"): columns of at least 196px that fill the row,
// so 5 branches sit in one row at 1440px (with the sidebar open); more branches wrap onto as many rows as needed.
const BRANCH_GRID = "grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,196px),1fr))]";

const STATUS_TONE = {
  working: "bg-success-soft text-success",
  break: "bg-neutral-soft text-neutral",
  absent: "bg-danger-soft text-danger",
  off: "bg-panel text-muted",
};

function Tile({ icon: Icon, alert = false, value, label, sub, to, className = "" }) {
  // row-span-3 + subgrid: the label, number and note rows line up with the tile beside it
  return (
    <Link to={to} className={`card focus-ring group row-span-3 grid min-w-0 grid-rows-subgrid content-start gap-1.5 p-3.5 sm:gap-2 sm:p-5 ${className}`}>
      <div className="flex items-start gap-2 text-sm leading-5 text-muted sm:items-center">
        <Icon size={16} className="mt-0.5 shrink-0 sm:mt-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 sm:truncate">{label}</span>
        <ArrowRight size={16} className="hidden shrink-0 text-subtle transition-colors group-hover:text-ink sm:block" aria-hidden="true" />
      </div>
      <div className={`t-kpi ${alert ? "text-danger" : ""}`}>{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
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
          <circle cx={CX} cy={CX} r={R} fill="none" stroke="#f3f4fc" strokeWidth={W} />
          <circle cx={CX} cy={CX} r={R - W / 2 - 6} fill="none" stroke="#eceef6" strokeWidth="1" />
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
