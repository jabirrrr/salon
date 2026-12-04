import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Search, Star, UserPlus, Users } from "lucide-react";
import Shell from "../components/Shell.jsx";
import Select from "../components/Select.jsx";
import { request, useStore } from "../store.jsx";
import { addDays, fmtDate, rupees } from "../lib/time.js";
import { Avatar, Button, Empty, ErrorNote, Modal, Tabs, inputCls } from "../components/ui.jsx";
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
        <Button variant="primary" icon={UserPlus} size="sm" onClick={() => setAddPerson(true)}>Add person</Button>
      </div>
      <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_12rem]">
        <label className="relative block">
          <span className="sr-only">Search by name</span>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className={`${inputCls} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" />
        </label>
        <Select value={branch} onChange={setBranch} aria-label="Branch" options={branchOptions} />
        <Select value={role} onChange={setRole} aria-label="Role" options={ROLE_FILTER} />
      </div>
      <div className="space-y-2">
        {shown.map((u) => {
          const off = u.active === false;
          return (
            <div key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-panel px-3 py-3">
              <span className={off ? "opacity-50" : ""}><Avatar name={u.id} size="sm" /></span>
              <div className={`min-w-0 flex-1 ${off ? "text-muted" : ""}`}>
                <div className="truncate text-sm font-medium">{u.id}</div>
                <div className="label">{u.label}</div>
              </div>
              {off
                ? <span className="rounded-full bg-neutral-soft px-3 py-1 text-xs text-neutral">Switched off</span>
                : <span className={`max-w-full truncate rounded-full px-3 py-1 text-xs ${u.branches !== "all" && !u.branches.length ? "bg-danger-soft text-danger" : "bg-white"}`}>{branchNames(u)}</span>}
              {/* a GM only for people who work ONLY at the GM's branches (the server refuses the others) */}
              {canSwitchChats(user) && !off && CHAT_ROLES.includes(u.role)
                && (isOwner || (u.editId && u.branches !== "all" && u.branches.every((b) => mine.includes(b)))) && <ChatAccessButton person={u} />}
              {u.editId && u.role !== "owner" && (
                <Button variant="soft" icon={Pencil} size="sm" onClick={() => setEditStaff(u)} aria-label={`Edit ${u.id}`}>Edit</Button>
              )}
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

const isoDay = (date) => { const d = new Date(`${date}T00:00:00Z`).getUTCDay(); return d === 0 ? 7 : d; };
const monthEnd = (date) => { const d = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7), 0)); return d.toISOString().slice(0, 10); };
const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : "—");
const stars = (avg) => (avg == null ? "—" : `${avg.toFixed(1)} ★`);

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

function Performance() {
  const { now, user, myBranches, db } = useStore();
  const today = now.date;
  const weekStart = today ? addDays(today, 1 - isoDay(today)) : "";
  const [period, setPeriod] = useState("week");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [branch, setBranch] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [sort, setSort] = useState({ key: "completed", desc: true });
  const [open, setOpen] = useState(null);

  const range = period === "week" ? { from: weekStart, to: weekStart && addDays(weekStart, 6) }
    : period === "month" ? { from: today && `${today.slice(0, 8)}01`, to: today && monthEnd(today) }
      : custom;
  const ready = range.from && range.to && range.to >= range.from;

  useEffect(() => {
    if (!ready) return;
    let live = true;
    setError(null);
    request("GET", `/staff/performance?from=${range.from}&to=${range.to}${branch ? `&branch_id=${encodeURIComponent(branch)}` : ""}`)
      .then((r) => { if (!live) return; if (r.ok) setData(r.data); else { setError(r); setData(null); } });
    return () => { live = false; };
  }, [range.from, range.to, branch, ready]);

  const col = COLUMNS.find((c) => c.key === sort.key);
  const rows = useMemo(() => [...(data?.stylists ?? [])].sort((a, b) => {
    const x = col.get(a), y = col.get(b);
    return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1);
  }), [data, sort, col]);
  const sortBy = (key) => setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== "name" }));
  const branchOptions = [{ value: "", label: user.role === "owner" ? "All branches" : "All my branches" },
    ...myBranches.map((b) => ({ value: b.id, label: b.name }))];
  const branchName = (id) => db.branches.find((b) => b.id === id)?.name ?? id;

  return (
    <div className="space-y-4">
      <section className="card card-pad">
        <div className="flex flex-wrap items-end gap-3">
          <Tabs value={period} onChange={setPeriod} tabs={[{ value: "week", label: "This week" }, { value: "month", label: "This month" }, { value: "custom", label: "Pick dates" }]} />
          {period === "custom" && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <label className="flex items-center gap-2">From <input type="date" className={`${inputCls} w-auto`} value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} /></label>
              <label className="flex items-center gap-2">to <input type="date" className={`${inputCls} w-auto`} value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} /></label>
            </div>
          )}
          <div className="w-full sm:ml-auto sm:w-56"><Select value={branch} onChange={setBranch} aria-label="Branch" options={branchOptions} /></div>
        </div>
        <p className="mt-2 text-xs text-muted">
          {ready ? `${fmtDate(range.from)} – ${fmtDate(range.to)}` : "Choose a start and an end date (up to 92 days)."} · Counts only bookings at {branch ? branchName(branch) : user.role === "owner" ? "every branch" : "your branches"}.
          Booked value is not money received.
        </p>
        <ErrorNote result={error} />
      </section>

      {data && (
        <section aria-label="Branch totals" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.branches.map((b) => (
            <div key={b.id} className="card card-pad">
              <div className="mb-2 text-sm font-medium">{b.name}</div>
              <dl className="grid grid-cols-3 gap-2 text-sm">
                <div><dt className="label">Visits</dt><dd className="font-medium">{b.completed}</dd></div>
                <div><dt className="label">Booked value</dt><dd className="font-medium">{rupees(b.booked_value_not_collected)}</dd></div>
                <div><dt className="label">Rating</dt><dd className="font-medium">{stars(b.rating_avg)}</dd></div>
              </dl>
            </div>
          ))}
        </section>
      )}

      {data && (
        <section className="card card-pad">
          <h2 className="mb-3 text-base font-medium">Stylists</h2>
          {!rows.length && <Empty icon={Users} title="No stylists at these branches" />}
          {/* Laptop: a sortable table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left">
                  {COLUMNS.map((c) => (
                    <th key={c.key} scope="col" className="whitespace-nowrap px-2 py-2 font-medium" aria-sort={sort.key === c.key ? (sort.desc ? "descending" : "ascending") : "none"}>
                      <button onClick={() => sortBy(c.key)} className="focus-ring inline-flex items-center gap-1 rounded text-muted hover:text-ink">
                        {c.label}{sort.key === c.key && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((s) => (
                  <tr key={s.id} onClick={() => setOpen(s)} className="cursor-pointer hover:bg-panel">
                    <td className="px-2 py-2"><button className="focus-ring flex items-center gap-2 rounded font-medium" onClick={(e) => { e.stopPropagation(); setOpen(s); }}><Avatar name={s.name} size="xs" />{s.name}{!s.active && <span className="text-xs text-muted">(off)</span>}</button></td>
                    <td className="px-2 py-2">{s.completed}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{rupees(s.booked_value_not_collected)}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{stars(s.rating_avg)} <span className="text-xs text-muted">({s.ratings})</span></td>
                    <td className="px-2 py-2">{s.no_show}</td>
                    <td className="px-2 py-2">{s.cancelled_late + s.cancelled_customer + s.cancelled_salon}</td>
                    <td className="px-2 py-2">{s.moved}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{s.served_customers ? `${s.returning_customers}/${s.served_customers}` : "—"}</td>
                    <td className="px-2 py-2">{s.busy_pct == null ? "—" : `${s.busy_pct}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Phone: one card per stylist */}
          <div className="space-y-2 md:hidden">
            <div className="flex items-center gap-2 text-xs text-muted">
              Sort by <div className="w-40"><Select value={sort.key} onChange={(k) => setSort({ key: k, desc: k !== "name" })} aria-label="Sort by" options={COLUMNS.map((c) => ({ value: c.key, label: c.label }))} /></div>
            </div>
            {rows.map((s) => (
              <button key={s.id} onClick={() => setOpen(s)} className="focus-ring block w-full rounded-2xl bg-panel p-3 text-left">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium"><Avatar name={s.name} size="xs" />{s.name}<span className="ml-auto text-xs text-muted">{stars(s.rating_avg)}</span></div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <span><span className="label block">Visits</span>{s.completed}</span>
                  <span><span className="label block">Booked value</span>{rupees(s.booked_value_not_collected)}</span>
                  <span><span className="label block">Busy</span>{s.busy_pct == null ? "—" : `${s.busy_pct}%`}</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {open && <StylistDetails s={open} range={range} branchName={branchName} onClose={() => setOpen(null)} />}
    </div>
  );
}

function StylistDetails({ s, range, branchName, onClose }) {
  const cancels = s.cancelled_late + s.cancelled_customer + s.cancelled_salon;
  const Row = ({ label, value, hint }) => (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 text-sm last:border-0">
      <span className="text-muted">{label}{hint && <span className="block text-xs">{hint}</span>}</span><span className="font-medium">{value}</span>
    </div>
  );
  return (
    <Modal title={s.name} subtitle={`${fmtDate(range.from)} – ${fmtDate(range.to)} · ${s.branch_ids.map(branchName).join(", ") || "no branch of yours"}`} onClose={onClose}
      footer={<Button onClick={onClose}>Close</Button>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="label mb-1 font-medium">Visits and value</h3>
          <Row label="Completed visits" value={s.completed} />
          <Row label="Still booked" value={s.still_booked} />
          <Row label="Booked value" hint="not money received" value={rupees(s.booked_value_not_collected)} />
          <Row label="Busy" hint={`${Math.round(s.booked_minutes / 60)} h booked of ${Math.round(s.shift_minutes / 60)} h on shift`} value={s.busy_pct == null ? "—" : `${s.busy_pct}%`} />
        </div>
        <div>
          <h3 className="label mb-1 font-medium">Customers</h3>
          <Row label="Rating" hint={`${s.ratings} rating${s.ratings === 1 ? "" : "s"}`} value={stars(s.rating_avg)} />
          <Row label="Repeat customers" hint="had visited the salon before" value={s.served_customers ? `${s.returning_customers} of ${s.served_customers} (${pct(s.returning_customers, s.served_customers)})` : "—"} />
          <Row label="No-shows" value={s.no_show} />
          <Row label="Cancelled" hint={`${s.cancelled_late} late · ${s.cancelled_customer} by customer · ${s.cancelled_salon} by salon`} value={cancels} />
          <Row label="Moved" value={s.moved} />
        </div>
      </div>
      <h3 className="label mb-2 mt-4 font-medium">Latest comments</h3>
      {s.comments.length ? (
        <ul className="space-y-2">
          {s.comments.map((c, i) => (
            <li key={i} className="rounded-2xl bg-panel px-3 py-2 text-sm">
              <div className="mb-0.5 flex items-center gap-1 text-xs text-muted"><Star size={12} aria-hidden="true" /> {c.stars} · {fmtDate(c.date)}</div>
              {c.text}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No comments in this period.</p>}
    </Modal>
  );
}
