import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, CalendarCheck, ChevronDown, Gauge, IndianRupee, Pencil, Repeat, Search, Star, Table2, UserPlus, UserX, Users } from "lucide-react";
import { PerformanceSkel } from "../components/Skeleton.jsx";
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
        <Tabs value={tab} onChange={setTab} tabs={[{ value: "people", label: "People" }, { value: "performance", label: "Performance" }]} />
      </div>
      {tab === "people" ? <People /> : <Performance />}
    </Shell>
  );
}

/* ---------------- People ---------------- */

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

  return (
    <section className="card card-pad">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-medium"><Users size={16} aria-hidden="true" /> People ({shown.length}{shown.length !== everyone.length ? ` of ${everyone.length}` : ""})</h2>
        <Button variant="primary" icon={UserPlus} onClick={() => setAddPerson(true)}>Add person</Button>
      </div>
      <div className={`mb-3 grid gap-2 ${myBranches.length > 1 || isOwner ? "sm:grid-cols-[minmax(0,1fr)_12rem_12rem]" : "sm:grid-cols-[minmax(0,1fr)_12rem]"}`}>
        <label className="relative block">
          <span className="sr-only">Search by name</span>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className={`${inputCls} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" />
        </label>
        {(myBranches.length > 1 || isOwner) && <Select value={branch} onChange={setBranch} aria-label="Branch" options={branchOptions} />}
        <Select value={role} onChange={setRole} aria-label="Role" options={ROLE_FILTER} />
      </div>
      <div className="space-y-2">
        {shown.map((u) => {
          const off = u.active === false;
          const where = branchNames(u);
          // a GM only for people who work ONLY at the GM's branches (the server refuses the others)
          const chat = canSwitchChats(user) && !off && CHAT_ROLES.includes(u.role)
            && (isOwner || (u.editId && u.branches !== "all" && u.branches.every((b) => mine.includes(b))));
          const canEdit = u.editId && u.role !== "owner";
          // Phones and tablets (UI audit 2026-12-05): name and role get the whole first line; branches, WhatsApp and
          // Edit follow below, always in that order, WhatsApp and Edit together on the right. From lg: fixed columns
          // (person | branches | WhatsApp | Edit), so they line up even when a row has no WhatsApp or no Edit.
          return (
            <div key={u.id} className="flex flex-col gap-2 rounded-2xl bg-panel px-3 py-3 lg:grid lg:grid-cols-[minmax(12rem,20rem)_minmax(0,1fr)_8.5rem_5.5rem] lg:items-center lg:gap-3">
              <div className="flex min-w-0 items-center gap-3 lg:col-start-1 lg:row-start-1">
                <span className={off ? "opacity-50" : ""}><Avatar name={u.id} size="sm" /></span>
                <div className={`min-w-0 flex-1 ${off ? "text-muted" : ""}`}>
                  <div className="truncate text-sm font-medium">{u.id}</div>
                  <div className="label truncate">{u.label}</div>
                </div>
              </div>
              <div className="flex min-h-8 flex-wrap items-center gap-2 sm:pl-11 lg:contents">
                <div className="flex min-w-0 max-w-full lg:col-start-2 lg:row-start-1">
                  {off
                    ? <span className="rounded-full bg-neutral-soft px-3 py-1 text-xs text-neutral">Switched off</span>
                    : <span title={where} className={`max-w-full truncate rounded-full px-3 py-1 text-xs ${u.branches !== "all" && !u.branches.length ? "bg-danger-soft text-danger" : "bg-white"}`}>{where}</span>}
                </div>
                {(chat || canEdit) && (
                  <div className="ml-auto flex items-center gap-2 lg:contents">
                    {chat && <ChatAccessButton person={u} className="lg:col-start-3 lg:row-start-1 lg:justify-self-start" />}
                    {/* below 640px the pencil alone, so the branch, WhatsApp and Edit fit on one line */}
                    {canEdit && (
                      <Button variant="soft" icon={Pencil} size="sm" className="max-sm:min-w-0 lg:col-start-4 lg:row-start-1 lg:justify-self-end"
                        onClick={() => setEditStaff(u)} aria-label={`Edit ${u.id}`}><span className="max-sm:hidden">Edit</span></Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {!shown.length && <p className="py-4 text-center text-sm text-muted">Nobody matches. Clear the search or the filters.</p>}
      </div>
      <p className="mt-3 text-xs text-muted">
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

function Tile({ icon: Icon, label, value, sub, children }) {
  return (
    <div className="card card-pad flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-2 text-xs font-medium text-muted"><Icon size={14} aria-hidden="true" />{label}</div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          {/* leading-tight: `truncate` clips to the line box, and a 24px box cut the tops and tails of ₹, commas and 9s */}
          <div className="truncate text-2xl font-semibold leading-tight text-ink">{value}</div>
          {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}

function Card({ title, sub, right, children, className = "" }) {
  return (
    <section className={`card card-pad min-w-0 ${className}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="text-base font-medium">{title}</h2>{sub && <p className="text-xs text-muted">{sub}</p>}</div>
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
      <section className="card card-pad">
        <div className="flex flex-wrap items-end gap-3">
          <Tabs value={period} onChange={setPeriod} tabs={[{ value: "week", label: "This week" }, { value: "month", label: "This month" }, { value: "custom", label: "Pick dates" }]} />
          {period === "custom" && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <label className="flex items-center gap-2">From <input type="date" className={`${inputCls} w-auto`} value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} /></label>
              <label className="flex items-center gap-2">to <input type="date" className={`${inputCls} w-auto`} value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} /></label>
            </div>
          )}
          {/* one branch only: nothing to choose */}
          {(myBranches.length > 1 || user.role === "owner") && <div className="w-full sm:ml-auto sm:w-56"><Select value={branch} onChange={setBranch} aria-label="Branch" options={branchOptions} /></div>}
        </div>
        <p className="mt-2 text-xs text-muted">
          {ready ? `${fmtDate(range.from)} – ${fmtDate(range.to)}` : "Choose a start and an end date (up to 92 days)."} · Bookings at {branch ? branchName(branch) : user.role === "owner" ? "every branch" : "your branches"}. Booked value is not money received.
        </p>
        <ErrorNote result={error} />
      </section>

      {/* first load: the Performance skeleton; later loads just fade the numbers on screen */}
      {!data && !error && ready && <div role="status"><span className="sr-only">Loading performance…</span><PerformanceSkel /></div>}
      {data && (
        <div className={`space-y-4 transition-opacity ${loading ? "opacity-60" : ""}`}>
          {/* Headline tiles */}
          <section aria-label="Totals" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Tile icon={CalendarCheck} label="Visits" value={visits} sub="completed">
              <Sparkline values={data.days.map((d) => d.completed)} width={72} />
            </Tile>
            <Tile icon={IndianRupee} label="Booked value" value={compactRupees(value)} sub="not money received" />
            <Tile icon={Star} label="Rating" value={ratingAvg == null ? "—" : ratingAvg.toFixed(1)} sub={`${ratings} rating${ratings === 1 ? "" : "s"}`}>
              <Stars value={ratingAvg} size={14} />
            </Tile>
            <Tile icon={Gauge} label="Busy" value={busy == null ? "—" : `${busy}%`} sub="booked of shift time">
              <div className="w-14"><Meter pct={busy} label="Busy" /></div>
            </Tile>
            <Tile icon={Repeat} label="Repeat customers" value={served ? `${pct(back, served)}%` : "—"} sub={served ? `${back} of ${served} came back` : "no visits yet"} />
            <Tile icon={UserX} label="No-shows" value={noShows} sub={noShowRate == null ? "—" : `${noShowRate}% of visits due`} />
          </section>

          {/* Visits per day + ratings */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2" title={trendKey === "completed" ? "Visits per day" : "Booked value per day"} sub="Hover a day for its number"
              right={<Tabs value={trendKey} onChange={setTrendKey} tabs={[{ value: "completed", label: "Visits" }, { value: "booked_value", label: "Value" }]} />}>
              <TrendChart days={data.days} valueKey={trendKey} format={trendKey === "completed" ? (v) => String(Math.round(v)) : compactRupees}
                label={trendKey === "completed" ? "Completed visits per day" : "Booked value per day"} />
            </Card>
            <Card title="Ratings" sub="How customers rated their stylist">
              <div className="mb-4 flex items-center gap-3">
                <span className="text-4xl font-semibold text-ink">{ratingAvg == null ? "—" : ratingAvg.toFixed(1)}</span>
                <span><Stars value={ratingAvg} size={18} /><span className="block text-xs text-muted">{ratings} rating{ratings === 1 ? "" : "s"}</span></span>
              </div>
              <StarBars counts={data.stars} />
            </Card>
          </div>

          {/* Stylists ranked */}
          <Card title="Stylists" sub={`Ranked by ${m.label.toLowerCase()} · tap one for details`}
            right={<Tabs value={measure} onChange={setMeasure} tabs={MEASURES.map((x) => ({ value: x.value, label: x.label }))} />}>
            <RankedBars rows={ranked} format={m.format} max={m.max} onPick={(id) => setOpen(st.find((s) => s.id === id))} empty="No stylists at these branches." />
          </Card>

          <div className={`grid gap-4 ${showsBranches ? "lg:grid-cols-2" : ""}`}>
            {/* What happened to each stylist's bookings */}
            <Card title="Visit outcomes" sub="Each stylist's bookings in this period" right={<OutcomeLegend />}>
              <ul className="space-y-1 md:space-y-3">
                {[...st].sort((a, b) => b.completed - a.completed).map((s) => {
                  const total = OUTCOMES.reduce((n, o) => n + outcomeValue(s, o.key), 0);
                  return (
                    <li key={s.id} className="grid grid-cols-[minmax(5rem,7rem)_minmax(0,1fr)_2.5rem] items-center gap-3">
                      <button onClick={() => setOpen(s)} className="focus-ring flex min-h-11 min-w-0 items-center gap-2 rounded text-left text-sm md:min-h-0"><Avatar name={s.name} size="xs" /><span className="truncate">{s.name}</span></button>
                      <OutcomeBar s={s} />
                      <span className="text-right text-xs tabular-nums text-muted">{total}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>

            {showsBranches && (
              <Card title="Branches" sub="Completed visits per branch">
                <RankedBars rows={[...data.branches].sort((a, b) => b.completed - a.completed).map((b) => ({ id: b.id, label: b.name, value: b.completed, dot: branchColor(b.id) }))}
                  onPick={(id) => setBranch(id)} />
                <ul className="mt-4 divide-y divide-line text-sm">
                  {data.branches.map((b) => (
                    <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 py-2">
                      <span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: branchColor(b.id) }} aria-hidden="true" /><span className="truncate">{b.name}</span></span>
                      <span className="whitespace-nowrap tabular-nums text-muted" title="Booked value, not money received">{compactRupees(b.booked_value_not_collected)}</span>
                      <span className="w-12 whitespace-nowrap text-right tabular-nums text-ink">{starsText(b.rating_avg)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>

          {/* Every number, as a table */}
          <section className="card card-pad">
            <button onClick={() => setShowTable((x) => !x)} aria-expanded={showTable} className="focus-ring -my-2.5 flex min-h-11 w-full items-center justify-between gap-2 rounded text-left md:my-0 md:min-h-0">
              <span className="flex items-center gap-2 text-base font-medium"><Table2 size={16} aria-hidden="true" /> All numbers as a table</span>
              <ChevronDown size={16} className={`text-muted transition-transform ${showTable ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {showTable && (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left">
                      {COLUMNS.map((c) => (
                        <th key={c.key} scope="col" className="whitespace-nowrap px-2 py-2 font-medium" aria-sort={sort.key === c.key ? (sort.desc ? "descending" : "ascending") : "none"}>
                          <button onClick={() => sortBy(c.key)} className="focus-ring inline-flex min-h-11 items-center gap-1 rounded text-muted hover:text-ink md:min-h-0">
                            {c.label}{sort.key === c.key && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  {/* a row is tapped for its details: 44px tall on phones */}
                  <tbody className="divide-y divide-line tabular-nums max-md:[&_td]:py-3">
                    {tableRows.map((s) => (
                      <tr key={s.id} onClick={() => setOpen(s)} className="cursor-pointer hover:bg-panel">
                        <td className="whitespace-nowrap px-2 py-2 font-medium">{s.name}{!s.active && <span className="text-xs text-muted"> (off)</span>}</td>
                        <td className="px-2 py-2">{s.completed}</td>
                        <td className="whitespace-nowrap px-2 py-2">{rupees(s.booked_value_not_collected)}</td>
                        <td className="whitespace-nowrap px-2 py-2">{starsText(s.rating_avg)} <span className="text-xs text-muted">({s.ratings})</span></td>
                        <td className="px-2 py-2">{s.no_show}</td>
                        <td className="px-2 py-2">{s.cancelled_late + s.cancelled_customer + s.cancelled_salon}</td>
                        <td className="px-2 py-2">{s.moved}</td>
                        <td className="whitespace-nowrap px-2 py-2">{s.served_customers ? `${s.returning_customers}/${s.served_customers}` : "—"}</td>
                        <td className="px-2 py-2">{s.busy_pct == null ? "—" : `${s.busy_pct}%`}</td>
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

function StylistDetails({ s, days, range, branchName, onClose }) {
  const cancels = s.cancelled_late + s.cancelled_customer + s.cancelled_salon;
  const repeat = pct(s.returning_customers, s.served_customers);
  const Fact = ({ label, value, sub }) => (
    <div className="rounded-2xl bg-panel px-3 py-2.5">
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
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">   {/* minmax: the chart fits a phone dialog (QA 2026-12-04) */}
        <div>
          <h3 className="label mb-2 font-medium">Visits per day</h3>
          <TrendChart days={days.map((d, i) => ({ date: d.date, completed: s.daily_completed[i] ?? 0 }))} label={`${s.name}: completed visits per day`} />
        </div>
        <div className="space-y-4">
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
            <li key={i} className="rounded-2xl bg-panel px-3 py-2 text-sm">
              <div className="mb-0.5 flex items-center gap-2 text-xs text-muted"><Stars value={c.stars} size={12} /> {fmtDate(c.date)}</div>
              {c.text}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No comments in this period.</p>}
    </Modal>
  );
}
