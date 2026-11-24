import { useState } from "react";
import { CalendarPlus, Search } from "lucide-react";
import Shell from "../components/Shell.jsx";
import MiniTable from "../components/MiniTable.jsx";
import BookingModal from "../components/BookingModal.jsx";
import AppointmentPanel from "../components/AppointmentPanel.jsx";
import { useStore } from "../store.jsx";
import { absenceOn, shiftOn, ACTIVE, breakEnd, breakMinutesOn, breaksOn, BREAK_LIMIT_MINUTES } from "../lib/rules.js";
import { dayName, mondayOf, addDays, stamp } from "../lib/time.js";
import { Avatar, Stat, Tabs, Empty } from "../components/ui.jsx";

const DOT = { north: "bg-[#4f5bd5]", central: "bg-[#e07b39]", south: "bg-[#159a86]", east: "bg-[#b8901a]", west: "bg-[#c2417a]", xmain: "bg-neutral-solid" }; // lib/branchColors.js

// Stylists board — the reference's card grid, one card per stylist the user may see.
export default function Stylists() {
  const { db, user, myBranches, branchId, now, nowStamp, t } = useStore();
  const [tab, setTab] = useState("today");
  const [q, setQ] = useState("");
  const [booking, setBooking] = useState(null);
  const [open, setOpen] = useState(null);
  const mine = myBranches.map((b) => b.id);
  const week = mondayOf(now.date);
  const seesRatings = user.role !== "receptionist"; // PRD §13: owner, BM (own branch), stylist (own)

  const stylists = db.users
    .filter((u) => u.role === "stylist" && u.org === user.org && u.branches.some((b) => mine.includes(b)))
    .filter((u) => tab === "all" || (shiftOn(db, u.id, branchId, now.date) && !absenceOn(db, u.id, now.date)))
    .filter((u) => u.id.toLowerCase().includes(q.toLowerCase()));

  return (
    <Shell title="Stylists" subtitle="Who works where, and their bookings at your branches">
      <div className="flex flex-wrap items-end gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[{ value: "today", label: `On shift today · ${db.branches.find((b) => b.id === branchId)?.name ?? "your branch"}`, dot: true }, { value: "all", label: "All stylists" }]} />
        <label className="relative mb-2 ml-auto">
          <Search size={15} className="absolute left-3 top-2.5 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for stylist" className="focus-ring w-48 rounded-lg bg-white py-2 pl-9 pr-3 text-sm border border-line outline-none" />
        </label>
      </div>
      <div className="mb-5 flex items-center gap-3 rounded-b-[1.5rem] rounded-tr-[1.5rem] bg-panel py-2">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent">{stylists.length}</span>
        <span className="text-sm text-muted">stylists</span>
      </div>

      {!stylists.length && <Empty title="No stylists match.">Try “All stylists”.</Empty>}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {stylists.map((s) => {
          const rows = db.appointments.filter((x) => x.stylist === s.id && mine.includes(x.branch));
          const upcoming = rows.filter((x) => x.state === "booked" && stamp(x.date, x.start) >= nowStamp).sort((a, b) => stamp(a.date, a.start) - stamp(b.date, b.start));
          const thisWeek = rows.filter((x) => x.date >= week && x.date <= addDays(week, 6));
          const rated = rows.filter((x) => x.rating);
          const shifts = db.shifts.filter((sh) => sh.stylist === s.id && mine.includes(sh.branch));
          const byBranch = [...new Set(shifts.map((sh) => sh.branch))].map((b) => {
            const days = shifts.filter((sh) => sh.branch === b).map((sh) => sh.day);
            return { b, text: days.length === 7 ? "Every day" : `${dayName(days[0])}–${dayName(days[days.length - 1])}`, time: `${t(shifts.find((sh) => sh.branch === b).start)}–${t(shifts.find((sh) => sh.branch === b).end)}` };
          });
          const absent = absenceOn(db, s.id, now.date);
          // BRK-1: today's breaks; over 90 minutes is flagged for owner and branch manager only (not receptionists)
          const breaksToday = breaksOn(db, s.id, now.date);
          const overBreaks = user.role !== "receptionist" && breakMinutesOn(db, s.id, now.date) > BREAK_LIMIT_MINUTES;
          return (
            <article key={s.id} className="rise card relative p-5">
              <div className="notch">
                <button onClick={() => setBooking({ stylist: s.id, branch: s.branches.includes(branchId) ? branchId : s.branches.find((b) => mine.includes(b)) })} aria-label={`Book with ${s.id}`} title={`Book with ${s.id}`} className="focus-ring hover:text-accent">
                  <CalendarPlus size={15} />
                </button>
              </div>
              <div className="flex gap-4">
                <div className="relative">
                  <Avatar name={s.id} size="lg" />
                  {upcoming.length > 0 && <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-danger-solid ring-2 ring-white" title="Has upcoming bookings" />}
                </div>
                <div className="min-w-0 flex-1 pr-6">
                  <div className="text-lg font-semibold leading-tight">{s.id}</div>
                  <div className="text-sm text-muted">{absent ? `Absent today (${absent.reason})` : s.label}</div>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                    {s.branches.filter((b) => mine.includes(b)).map((b) => (
                      <span key={b} className="flex items-center gap-1.5 text-xs">
                        <span className={`h-2 w-2 rounded-full ${DOT[b]}`} /> {db.branches.find((x) => x.id === b)?.name ?? b}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
                {byBranch.map((x) => <Stat key={x.b} label={`Shift · ${db.branches.find((b) => b.id === x.b)?.name ?? x.b}`} value={`${x.text}, ${x.time}`} />)}
                {breaksToday.length > 0 && (
                  <div>
                    <Stat label="Break today" value={breaksToday.map((b) => `${t(b.start)}–${t(breakEnd(b))}`).join(", ")} />
                    {overBreaks && <span className="mt-1 inline-block rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-medium text-danger">Over 90 min</span>}
                  </div>
                )}
                <Stat label="This week" value={`${thisWeek.filter((x) => ACTIVE.includes(x.state)).length} active · ${thisWeek.length} total`} />
                {seesRatings && <Stat label="Rating (internal)" value={rated.length ? `${(rated.reduce((t, x) => t + x.rating.stars, 0) / rated.length).toFixed(1)}★ from ${rated.length}` : "No ratings yet"} />}
              </div>
              <div className="mt-4">
                <MiniTable
                  title={upcoming.length ? "Upcoming" : "Recent"}
                  rows={upcoming.length ? upcoming : [...rows].sort((a, b) => stamp(b.date, b.start) - stamp(a.date, a.start))}
                  first={(x) => db.customers.find((c) => c.id === x.customer)?.name ?? "Customer"}
                  onOpen={setOpen}
                />
              </div>
            </article>
          );
        })}
      </div>
      {booking && <BookingModal initial={{ ...booking }} onClose={() => setBooking(null)} />}
      {open && <AppointmentPanel key={open} apptId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </Shell>
  );
}
