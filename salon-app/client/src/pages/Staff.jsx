import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown, ArrowUp, CalendarCheck, ChevronDown, Gauge, IndianRupee, ListChecks, Pencil, Repeat, Search, Star, Store, Table2, TrendingUp, Trophy,
  UserPlus, UserX, Users,
} from "lucide-react";
import Shell from "../components/Shell.jsx";
import Select from "../components/Select.jsx";
import { request, useStore } from "../store.jsx";
import { addDays, fmtDate, rupees } from "../lib/time.js";
import { Avatar, Button, Empty, ErrorNote, Modal, Tabs, inputCls } from "../components/ui.jsx";
import { branchColor } from "../lib/branchColors.js";
import { compactRupees, Meter, OUTCOMES, OutcomeBar, OutcomeLegend, outcomeValue, RankedBars, Sparkline, StarBars, Stars, TrendChart } from "../components/PerfCharts.jsx";
import { AddPersonModal, ChatAccessButton, CHAT_ROLES, StaffModal, canSwitchChats } from "./Setup.jsx";

// Staff (developer decision 2026-12-04): the people (moved here from "Staff & services") and their performance.
// Owner: everyone. General manager and branch manager: the people at their branches. The server decides what each may
// change (editId, WhatsApp switch) and counts performance only from bookings at the user's own branches.
export default function Staff() {
  const { user, org, myBranches } = useStore();
  const [tab, setTab] = useState("people");
  const where = user.role === "owner" ? org.name : myBranches.map((b) => b.name).join(", ");
  return (
    <Shell title="Staff" subtitle={where} showBranch={false}>
      <div className="mb-4">
        <Tabs id="staff-tab" panelId="staff-panel" label="Staff" value={tab} onChange={setTab} tabs={[{ value: "people", label: "People" }, { value: "performance", label: "Performance" }]} />
      </div>
      <div role="tabpanel" id="staff-panel" aria-labelledby={`staff-tab-${tab}`}>
        {tab === "people" ? <People /> : <Performance />}
      </div>
    </Shell>
  );
}

/* ---------------- People ---------------- */

const PEOPLE_COLS = "lg:grid-cols-[minmax(11rem,1.1fr)_minmax(0,1.3fr)_9.5rem_6.5rem]";

const ROLE_FILTER = [
  { value: "", label: "Every role" },
  { value: "owner", label: "Owner" },
  { value: "gm", label: "General manager" },
  { value: "manager", label: "Branch manager" },
  { value: "receptionist", label: "Receptionist" },
  { value: "stylist", label: "Stylist" },
];

function People() {
  const { db, user, myBranches } = useStore();
  const isOwner = user.role === "owner";
  const mine = myBranches.map((b) => b.id);
  const [q, setQ] = useState("");
  const [branch, setBranch] = useState("");
  const [role, setRole] = useState("");
  const [editStaff, setEditStaff] = useState(null);
  const [addPerson, setAddPerson] = useState(false);
  const branchName = (id) => db.branches.find((b) => b.id === id)?.name;
  const branchNames = (u) => {
    if (u.branches === "all") return "All branches";
    if (!u.branches.length) return "No branch";
    const known = u.branches.map(branchName).filter(Boolean);
    const others = u.branches.length - known.length;   // branches this user can't see
    return known.length ? `${known.join(", ")}${others ? ` + ${others} other` : ""}` : "Another branch";
  };
  const everyone = db.users.filter((u) => u.org === user.org && (isOwner || (u.branches !== "all" && u.branches.some((b) => mine.includes(b)))));
  const shown = everyone.filter((u) => (!q || u.id.toLowerCase().includes(q.trim().toLowerCase()))
    && (!role || u.role === role)
    && (!branch || u.branches === "all" || u.branches.includes(branch)));
  const branchOptions = [{ value: "", label: isOwner ? "All branches" : "All my branches" },
    ...(isOwner ? db.branches.filter((b) => b.org === user.org) : myBranches).map((b) => ({ value: b.id, label: b.name }))];
  // Staff who can reach only one branch get no branch filter (2026-12-04): there is nothing to choose between.
  const pickBranch = myBranches.length > 1;

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-3 pt-4 md:px-5">
        <h2 className="flex items-center gap-3 t-card">
          <span className="icon-chip icon-chip-sm"><Users size={16} strokeWidth={1.75} aria-hidden="true" /></span>
          People <span className="rounded-full bg-panel px-2 py-0.5 text-xs font-medium text-muted">{shown.length}{shown.length !== everyone.length ? ` of ${everyone.length}` : ""}</span>
        </h2>
        <Button variant="primary" icon={UserPlus} size="sm" onClick={() => setAddPerson(true)}>Add person</Button>
      </div>
      <div className={`grid gap-2 px-4 pb-4 md:px-5 ${pickBranch ? "sm:grid-cols-[minmax(0,1fr)_12rem_12rem]" : "sm:grid-cols-[minmax(0,1fr)_12rem]"}`}>
        <label className="relative block">
          <span className="sr-only">Search by name</span>
          <Search size={16} strokeWidth={1.75} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className={`${inputCls} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" />
        </label>
        {pickBranch && <Select value={branch} onChange={setBranch} aria-label="Branch" options={branchOptions} />}
        <Select value={role} onChange={setRole} aria-label="Role" options={ROLE_FILTER} />
      </div>
      {/* Desktop: one grid for the headings and every row, so the columns line up (also when a row has no Edit) */}
      <div className={`hidden gap-4 border-y border-line bg-panel px-5 py-2 text-xs font-medium text-muted lg:grid ${PEOPLE_COLS}`} aria-hidden="true">
        <span>Person</span><span>Branches</span><span>WhatsApp chats</span><span className="text-right">Manage</span>
      </div>
      <ul className="divide-y divide-line border-t border-line lg:border-t-0">
        {shown.map((u) => {
          const off = u.active === false;
          const chat = canSwitchChats(user) && !off && CHAT_ROLES.includes(u.role)
            && (isOwner || (u.editId && u.branches !== "all" && u.branches.every((b) => mine.includes(b))));
          const edit = u.editId && u.role !== "owner"
            && <Button variant="outline" icon={Pencil} size="sm" onClick={() => setEditStaff(u)} aria-label={`Edit ${u.id}`}>Edit</Button>;
          return (
            <li key={u.id} className={`grid gap-3 px-4 py-3 md:px-5 lg:items-center lg:gap-4 ${PEOPLE_COLS} ${off ? "bg-panel/60" : ""}`}>
              <div className="flex min-w-0 items-center gap-3">
                <span className={off ? "opacity-50" : ""}><Avatar name={u.id} size="sm" /></span>
                <div className={`min-w-0 flex-1 ${off ? "text-muted" : ""}`}>
                  <div className="truncate text-sm font-semibold">{u.id}</div>
                  <div className="label">{u.label}</div>
                </div>
                {edit && <div className="shrink-0 lg:hidden">{edit}</div>}
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-2 pl-11 lg:contents">
                <div className="min-w-0 max-w-full">
                  {off
                    ? <span className="inline-block rounded-full bg-neutral-soft px-3 py-1 text-xs text-neutral">Switched off</span>
                    : <span className={`inline-block max-w-full truncate rounded-full px-3 py-1 text-xs ${u.branches !== "all" && !u.branches.length ? "bg-danger-soft text-danger" : "bg-panel text-ink"}`}>{branchNames(u)}</span>}
                </div>
                {/* a GM only for people who work ONLY at the GM's branches (the server refuses the others) */}
                <div className={chat ? "" : "hidden lg:block"}>{chat ? <ChatAccessButton person={u} /> : <span className="text-xs text-subtle" aria-hidden="true">—</span>}</div>
                <div className="hidden lg:block lg:text-right">{edit}</div>
              </div>
            </li>
          );
        })}
        {!shown.length && <li className="px-4 py-8 text-center text-sm text-muted">Nobody matches. Clear the search or the filters.</li>}
      </ul>
      <p className="border-t border-line px-4 py-3 text-xs text-muted md:px-5">
        {isOwner
          ? "You manage staff at every branch. A new person gets a temporary password from you and must choose their own the first time they sign in."
          : user.role === "gm"
            ? "You manage the branch managers, receptionists and stylists at your branches. For someone who also works at a branch that isn't yours, you change only your branches' part; switching them off is the owner's."
            : "You manage the stylists and receptionists at your branch. For someone who also works at another branch, you change only your branch's part; switching them off or changing their services is the owner's."}
      </p>
      {editStaff && <StaffModal person={editStaff} onClose={() => setEditStaff(null)} />}
      {addPerson && <AddPersonModal onClose={() => setAddPerson(false)}
        onEditShifts={(id) => { setAddPerson(false); const p = db.users.find((x) => x.id === id); if (p) setEditStaff(p); }} />}
    </section>
  );
}

/* ---------------- Performance ---------------- */
// Visual first (2026-12-04, "performance in visuals"): headline tiles, visits per day, ratings, stylists ranked by the
// chosen measure, each stylist's visit outcomes, branches side by side, and a full table one tap away.

const isoDay = (date) => { const d = new Date(`${date}T00:00:00Z`).getUTCDay(); return d === 0 ? 7 : d; };
const monthEnd = (date) => { const d = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7), 0)); return d.toISOString().slice(0, 10); };
const pct = (n, d) => (d ? Math.round((n / d) * 100) : null);
const starsText = (avg) => (avg == null ? "—" : `${avg.toFixed(1)} ★`);
const sum = (rows, f) => rows.reduce((n, r) => n + (f(r) ?? 0), 0);

const MEASURES = [
  { value: "completed", label: "Visits", get: (s) => s.completed, format: (v) => String(v) },
  { value: "value", label: "Booked value", get: (s) => s.booked_value_not_collected, format: compactRupees },
  { value: "rating", label: "Rating", get: (s) => s.rating_avg, format: (v) => `${v.toFixed(1)} ★`, max: 5 },
  { value: "busy", label: "Busy %", get: (s) => s.busy_pct, format: (v) => `${v}%`, max: 100 },
];

const COLUMNS = [
  { key: "name", label: "Stylist", get: (s) => s.name.toLowerCase() },
  { key: "completed", label: "Visits", get: (s) => s.completed },
  { key: "value", label: "Booked value", get: (s) => s.booked_value_not_collected },
  { key: "rating", label: "Rating", get: (s) => s.rating_avg ?? -1 },
  { key: "noshow", label: "No-shows", get: (s) => s.no_show },
  { key: "cancels", label: "Cancels", get: (s) => s.cancelled_late + s.cancelled_customer + s.cancelled_salon },
  { key: "moved", label: "Moves", get: (s) => s.moved },
  { key: "repeat", label: "Repeat", get: (s) => (s.served_customers ? s.returning_customers / s.served_customers : -1) },
  { key: "busy", label: "Busy", get: (s) => s.busy_pct ?? -1 },
];

// KPI card: a soft coloured icon chip, the label, a big number, one line of context, and an optional mini chart.
function Tile({ icon: Icon, tone, label, value, sub, children }) {
  return (
    <div className="card flex min-w-0 flex-col gap-3 p-4 md:p-5">
      <div className="flex items-center gap-2.5">
        <span className={`icon-chip icon-chip-sm ${tone}`}><Icon size={16} strokeWidth={1.75} aria-hidden="true" /></span>
        <span className="min-w-0 text-[13px] font-medium leading-tight text-muted">{label}</span>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <div className="min-w-0">
          <div className="t-kpi truncate leading-none">{value}</div>
          {sub && <div className="mt-1.5 text-xs text-muted">{sub}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}

// Section card: icon chip + title (16px semibold) + a line under it, actions on the right.
function Card({ icon: Icon, tone = "", title, sub, right, children, className = "" }) {
  return (
    <section className={`card min-w-0 p-4 md:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {Icon && <span className={`icon-chip icon-chip-sm ${tone}`}><Icon size={16} strokeWidth={1.75} aria-hidden="true" /></span>}
          <div className="min-w-0"><h2 className="t-card">{title}</h2>{sub && <p className="text-xs text-muted">{sub}</p>}</div>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

function Performance() {
  const { now, user, myBranches, db } = useStore();
  const today = now.date;
  const weekStart = today ? addDays(today, 1 - isoDay(today)) : "";
  const [period, setPeriod] = useState("week");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [branch, setBranch] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [measure, setMeasure] = useState("completed");
  const [trendKey, setTrendKey] = useState("completed");
  const [showTable, setShowTable] = useState(false);
  const [sort, setSort] = useState({ key: "completed", desc: true });
  const [open, setOpen] = useState(null);

  const range = period === "week" ? { from: weekStart, to: weekStart && addDays(weekStart, 6) }
    : period === "month" ? { from: today && `${today.slice(0, 8)}01`, to: today && monthEnd(today) }
      : custom;
  const ready = range.from && range.to && range.to >= range.from;

  useEffect(() => {
    if (!ready) return;
    let live = true;
    setError(null); setLoading(true);
    request("GET", `/staff/performance?from=${range.from}&to=${range.to}${branch ? `&branch_id=${encodeURIComponent(branch)}` : ""}`)
      .then((r) => { if (!live) return; setLoading(false); if (r.ok) setData(r.data); else { setError(r); setData(null); } });
    return () => { live = false; };
  }, [range.from, range.to, branch, ready]);

  const st = data?.stylists ?? [];
  const m = MEASURES.find((x) => x.value === measure);
  const ranked = st.map((s) => ({ id: s.id, label: s.name, value: m.get(s) }))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const col = COLUMNS.find((c) => c.key === sort.key);
  const tableRows = useMemo(() => [...st].sort((a, b) => {
    const x = col.get(a), y = col.get(b);
    return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1);
  }), [st, sort, col]);
  const sortBy = (key) => setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== "name" }));
  const branchOptions = [{ value: "", label: user.role === "owner" ? "All branches" : "All my branches" },
    ...myBranches.map((b) => ({ value: b.id, label: b.name }))];
  const branchName = (id) => db.branches.find((b) => b.id === id)?.name ?? id;

  // Headline numbers for the whole scope
  const visits = sum(st, (s) => s.completed);
  const value = sum(st, (s) => s.booked_value_not_collected);
  const ratings = sum(st, (s) => s.ratings);
  const ratingAvg = ratings ? sum(st, (s) => (s.rating_avg ?? 0) * s.ratings) / ratings : null;
  const busy = pct(sum(st, (s) => s.booked_minutes), sum(st, (s) => s.shift_minutes));
  const served = sum(st, (s) => s.served_customers), back = sum(st, (s) => s.returning_customers);
  const noShows = sum(st, (s) => s.no_show);
  const noShowRate = pct(noShows, visits + noShows);
  const showsBranches = (data?.branches.length ?? 0) > 1;

  return (
    <div className="space-y-4">
      {/* Filters: one row above everything they scope */}
      <section className="card p-4 md:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <Tabs wrap label="Period" value={period} onChange={setPeriod} tabs={[{ value: "week", label: "This week" }, { value: "month", label: "This month" }, { value: "custom", label: "Pick dates" }]} />
          {period === "custom" && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <label className="flex items-center gap-2">From <input type="date" className={`${inputCls} w-auto`} value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} /></label>
              <label className="flex items-center gap-2">to <input type="date" className={`${inputCls} w-auto`} value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} /></label>
            </div>
          )}
          {myBranches.length > 1 && <div className="w-full sm:ml-auto sm:w-56"><Select value={branch} onChange={setBranch} aria-label="Branch" options={branchOptions} /></div>}
        </div>
        <p className="mt-3 text-xs text-muted">
          {ready ? `${fmtDate(range.from)} – ${fmtDate(range.to)}` : "Choose a start and an end date (up to 92 days)."} · Bookings at {branch ? branchName(branch) : user.role === "owner" ? "every branch" : "your branches"}. Booked value is not money received.
        </p>
        <ErrorNote result={error} />
      </section>

      {/* First load: a light placeholder in the shape of the page */}
      {!data && loading && <PerfSkeleton />}

      {data && (
        <div className={`space-y-4 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading || undefined}>
          {/* Headline tiles */}
          <section aria-label="Totals" className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
            <Tile icon={CalendarCheck} tone="bg-accent-soft text-accent-ink" label="Visits" value={visits} sub="completed">
              <Sparkline values={data.days.map((d) => d.completed)} width={76} />
            </Tile>
            <Tile icon={IndianRupee} tone="bg-progress-soft text-progress" label="Booked value" value={compactRupees(value)} sub="not money received" />
            <Tile icon={Star} tone="bg-warning-soft text-warning" label="Rating" value={ratingAvg == null ? "—" : ratingAvg.toFixed(1)} sub={`${ratings} rating${ratings === 1 ? "" : "s"}`}>
              <Stars value={ratingAvg} size={14} />
            </Tile>
            <Tile icon={Gauge} tone="bg-info-soft text-info" label="Busy" value={busy == null ? "—" : `${busy}%`} sub="booked of shift time">
              <div className="w-16"><Meter pct={busy} label="Busy" /></div>
            </Tile>
            <Tile icon={Repeat} tone="bg-success-soft text-success" label="Repeat customers" value={served ? `${pct(back, served)}%` : "—"} sub={served ? `${back} of ${served} came back` : "no visits yet"} />
            <Tile icon={UserX} tone="bg-danger-soft text-danger" label="No-shows" value={noShows} sub={noShowRate == null ? "—" : `${noShowRate}% of visits due`} />
          </section>

          {/* Visits per day + ratings */}
          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2" icon={TrendingUp} title={trendKey === "completed" ? "Visits per day" : "Booked value per day"} sub="Tap or hover a day for its number"
              right={<Tabs value={trendKey} onChange={setTrendKey} tabs={[{ value: "completed", label: "Visits" }, { value: "booked_value", label: "Value" }]} />}>
              <TrendChart days={data.days} valueKey={trendKey} format={trendKey === "completed" ? (v) => String(Math.round(v)) : compactRupees}
                label={trendKey === "completed" ? "Completed visits per day" : "Booked value per day"} />
            </Card>
            <Card icon={Star} tone="bg-warning-soft text-warning" title="Ratings" sub="How customers rated their stylist">
              <div className="mb-5 flex items-center gap-4 rounded-xl bg-panel px-4 py-3">
                <span className="text-[40px] font-semibold leading-none tracking-[-0.03em] text-ink">{ratingAvg == null ? "—" : ratingAvg.toFixed(1)}</span>
                <span className="min-w-0">
                  <Stars value={ratingAvg} size={18} />
                  <span className="mt-1 block text-xs text-muted">{ratings} rating{ratings === 1 ? "" : "s"} · out of 5</span>
                </span>
              </div>
              <StarBars counts={data.stars} />
            </Card>
          </div>

          {/* Stylists ranked */}
          <Card icon={Trophy} title="Stylists" sub={`Ranked by ${m.label.toLowerCase()} · tap one for details`}
            right={<>
              <div className="w-full sm:hidden"><Select value={measure} onChange={setMeasure} aria-label="Rank stylists by" options={MEASURES.map((x) => ({ value: x.value, label: `Rank by ${x.label.toLowerCase()}` }))} /></div>
              <div className="hidden sm:block"><Tabs value={measure} onChange={setMeasure} tabs={MEASURES.map((x) => ({ value: x.value, label: x.label }))} /></div>
            </>}>
            <RankedBars rows={ranked} format={m.format} max={m.max} onPick={(id) => setOpen(st.find((s) => s.id === id))} empty="No stylists at these branches." />
          </Card>

          <div className={`grid gap-4 ${showsBranches ? "xl:grid-cols-2" : ""}`}>
            {/* What happened to each stylist's bookings */}
            <Card icon={ListChecks} title="Visit outcomes" sub="Each stylist's bookings in this period">
              <div className="mb-4"><OutcomeLegend /></div>
              <ul className="space-y-1">
                {[...st].sort((a, b) => b.completed - a.completed).map((s) => {
                  const total = OUTCOMES.reduce((n, o) => n + outcomeValue(s, o.key), 0);
                  return (
                    <li key={s.id} className="grid grid-cols-[minmax(6rem,9rem)_minmax(0,1fr)_2.5rem] items-center gap-3">
                      <button onClick={() => setOpen(s)} className="focus-ring flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-1 text-left text-sm font-medium hover:bg-panel md:min-h-10"><Avatar name={s.name} size="xs" /><span className="truncate">{s.name}</span></button>
                      <OutcomeBar s={s} />
                      <span className="text-right text-xs font-medium tabular-nums text-muted">{total}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>

            {showsBranches && (
              <Card icon={Store} title="Branches" sub="Completed visits per branch · tap one to see only it">
                <RankedBars rows={[...data.branches].sort((a, b) => b.completed - a.completed).map((b) => ({ id: b.id, label: b.name, value: b.completed, dot: branchColor(b.id) }))}
                  onPick={(id) => setBranch(id)} />
                <ul className="mt-4 divide-y divide-line rounded-xl border border-line text-sm">
                  <li className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-4 bg-panel px-3 py-2 text-xs font-medium text-muted" aria-hidden="true">
                    <span>Branch</span><span>Booked value</span><span className="w-14 text-right">Rating</span>
                  </li>
                  {data.branches.map((b) => (
                    <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 px-3 py-2.5">
                      <span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: branchColor(b.id) }} aria-hidden="true" /><span className="truncate">{b.name}</span></span>
                      <span className="whitespace-nowrap tabular-nums text-muted" title="Booked value, not money received">{compactRupees(b.booked_value_not_collected)}</span>
                      <span className="w-14 whitespace-nowrap text-right tabular-nums font-medium text-ink">{starsText(b.rating_avg)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>

          {/* Every number, as a table */}
          <section className="card p-2">
            <button onClick={() => setShowTable((x) => !x)} aria-expanded={showTable} className="focus-ring flex min-h-12 w-full items-center justify-between gap-2 rounded-xl px-3 text-left hover:bg-panel">
              <span className="flex items-center gap-3 t-card"><span className="icon-chip icon-chip-sm"><Table2 size={16} strokeWidth={1.75} aria-hidden="true" /></span> All numbers as a table</span>
              <ChevronDown size={18} strokeWidth={1.75} className={`text-muted transition-transform ${showTable ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {showTable && (
              <div className="scroll-thin m-2 mt-1 overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="bg-panel text-left">
                      {COLUMNS.map((c) => (
                        <th key={c.key} scope="col" className="whitespace-nowrap px-3 py-1 text-xs font-medium" aria-sort={sort.key === c.key ? (sort.desc ? "descending" : "ascending") : "none"}>
                          <button onClick={() => sortBy(c.key)} className={`focus-ring inline-flex min-h-10 items-center gap-1 rounded-md hover:text-ink ${sort.key === c.key ? "text-accent-ink" : "text-muted"}`}>
                            {c.label}{sort.key === c.key && (sort.desc ? <ArrowDown size={12} aria-hidden="true" /> : <ArrowUp size={12} aria-hidden="true" />)}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line tabular-nums">
                    {tableRows.map((s) => (
                      <tr key={s.id} onClick={() => setOpen(s)} className="h-11 cursor-pointer transition-colors hover:bg-panel">
                        <td className="whitespace-nowrap px-3 py-2 font-medium">{s.name}{!s.active && <span className="text-xs text-muted"> (off)</span>}</td>
                        <td className="px-3 py-2">{s.completed}</td>
                        <td className="whitespace-nowrap px-3 py-2">{rupees(s.booked_value_not_collected)}</td>
                        <td className="whitespace-nowrap px-3 py-2">{starsText(s.rating_avg)} <span className="text-xs text-muted">({s.ratings})</span></td>
                        <td className="px-3 py-2">{s.no_show}</td>
                        <td className="px-3 py-2">{s.cancelled_late + s.cancelled_customer + s.cancelled_salon}</td>
                        <td className="px-3 py-2">{s.moved}</td>
                        <td className="whitespace-nowrap px-3 py-2">{s.served_customers ? `${s.returning_customers}/${s.served_customers}` : "—"}</td>
                        <td className="px-3 py-2">{s.busy_pct == null ? "—" : `${s.busy_pct}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {open && <StylistDetails s={open} days={data?.days ?? []} range={range} branchName={branchName} onClose={() => setOpen(null)} />}
    </div>
  );
}

// Loading placeholder: six tiles and two chart cards, quiet shimmer
function PerfSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="card space-y-3 p-4"><div className="skeleton h-10 w-10 rounded-xl" /><div className="skeleton h-3 w-20" /><div className="skeleton h-7 w-16" /></div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2"><div className="skeleton mb-4 h-4 w-40" /><div className="skeleton h-52 w-full rounded-xl" /></div>
        <div className="card p-5"><div className="skeleton mb-4 h-4 w-24" /><div className="skeleton h-52 w-full rounded-xl" /></div>
      </div>
      <p className="sr-only" role="status">Loading performance…</p>
    </div>
  );
}

function StylistDetails({ s, days, range, branchName, onClose }) {
  const cancels = s.cancelled_late + s.cancelled_customer + s.cancelled_salon;
  const repeat = pct(s.returning_customers, s.served_customers);
  const Fact = ({ label, value, sub }) => (
    <div className="min-w-0 rounded-xl bg-panel px-3 py-2.5">
      <div className="text-xs text-muted">{label}</div>
      <div className="text-lg font-semibold leading-tight text-ink">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  );
  return (
    <Modal title={s.name} subtitle={`${fmtDate(range.from)} – ${fmtDate(range.to)} · ${s.branch_ids.map(branchName).join(", ") || "no branch of yours"}`} onClose={onClose} wide
      footer={<Button onClick={onClose}>Close</Button>}>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Avatar name={s.name} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><Stars value={s.rating_avg} size={18} /><span className="text-sm font-medium">{starsText(s.rating_avg)}</span><span className="text-xs text-muted">{s.ratings} rating{s.ratings === 1 ? "" : "s"}</span></div>
          <div className="mt-2 flex items-center gap-3">
            <span className="w-24 text-xs text-muted">Busy {s.busy_pct == null ? "—" : `${s.busy_pct}%`}</span>
            <div className="max-w-xs flex-1"><Meter pct={s.busy_pct} label={`${s.name} busy`} /></div>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Fact label="Visits" value={s.completed} sub={`${s.still_booked} still booked`} />
        <Fact label="Booked value" value={compactRupees(s.booked_value_not_collected)} sub="not money received" />
        <Fact label="Repeat customers" value={repeat == null ? "—" : `${repeat}%`} sub={s.served_customers ? `${s.returning_customers} of ${s.served_customers}` : "no visits yet"} />
        <Fact label="Busy" value={s.busy_pct == null ? "—" : `${s.busy_pct}%`} sub={`${Math.round(s.booked_minutes / 60)} h of ${Math.round(s.shift_minutes / 60)} h on shift`} />
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
        <div className="min-w-0">
          <h3 className="label mb-2 font-medium">Visits per day</h3>
          <TrendChart days={days.map((d, i) => ({ date: d.date, completed: s.daily_completed[i] ?? 0 }))} label={`${s.name}: completed visits per day`} />
        </div>
        <div className="min-w-0 space-y-4">
          <div>
            <h3 className="label mb-2 font-medium">Outcomes</h3>
            <OutcomeBar s={s} height={12} />
            <div className="mt-2"><OutcomeLegend /></div>
            <p className="mt-2 text-xs text-muted">{s.no_show} no-show · {cancels} cancelled ({s.cancelled_late} late, {s.cancelled_customer} by customer, {s.cancelled_salon} by salon) · {s.moved} moved</p>
          </div>
          <div>
            <h3 className="label mb-2 font-medium">Stars</h3>
            <StarBars counts={s.stars} />
          </div>
        </div>
      </div>
      <h3 className="label mb-2 mt-4 font-medium">Latest comments</h3>
      {s.comments.length ? (
        <ul className="space-y-2">
          {s.comments.map((c, i) => (
            <li key={i} className="rounded-xl bg-panel px-3 py-2 text-sm">
              <div className="mb-0.5 flex items-center gap-2 text-xs text-muted"><Stars value={c.stars} size={12} /> {fmtDate(c.date)}</div>
              {c.text}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No comments in this period.</p>}
    </Modal>
  );
}
