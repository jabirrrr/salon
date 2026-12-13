import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Eye, EyeOff, Moon } from "lucide-react";
import Shell from "../components/Shell.jsx";
import BookingModal from "../components/BookingModal.jsx";
import AppointmentPanel from "../components/AppointmentPanel.jsx";
import { useStore } from "../store.jsx";
import { absenceOn, ACTIVE, breakEnd, breaksOn, closureOn, endOf, apptMinutes, hoursOn, shiftOn, stylistsAt } from "../lib/rules.js";
import { addDays, fmtDate, fmtDateLong, stamp, toHHMM, toMin } from "../lib/time.js";
import { laneLayout } from "../lib/lanes.js";
import { Avatar, Button, DemoTag, Empty, SourceTag, StatePill, STATE_LABEL } from "../components/ui.jsx";

const PX = 1.3; // pixels per minute
const GAP = 4;  // px between side-by-side blocks (lanes: ../lib/lanes.js)

// W6 Branch calendar (day view): one column per stylist on shift at this branch.
export default function DayView() {
  const { db, branchId, now, nowStamp, api, t } = useStore();
  const loc = useLocation();
  const [date, setDate] = useState(loc.state?.date ?? now.date);
  // Opened from the notification bell with a date: show that day (also when the day view is already open)
  useEffect(() => { if (loc.state?.date) setDate(loc.state.date); }, [loc.key]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [hide, setHide] = useState(true);
  const [booking, setBooking] = useState(null);
  const [open, setOpen] = useState(null);
  const [mobileStylist, setMobileStylist] = useState(null);

  const branch = db.branches.find((b) => b.id === branchId);
  const hours = hoursOn(db, branchId, date);
  const closure = closureOn(db, branchId, date);
  const cols = stylistsAt(db, branchId)
    .map((st) => ({ st, shift: shiftOn(db, st, branchId, date), absence: absenceOn(db, st, date) }))
    .filter((c) => c.shift);
  const visible = (x) => x.branch === branchId && x.date === date && (!hide || ACTIVE.includes(x.state));
  const appts = db.appointments.filter(visible);
  const activeCount = db.appointments.filter((x) => x.branch === branchId && x.date === date && x.state === "booked").length;
  const open0 = hours ? toMin(hours.open) : 600;
  const close0 = hours ? toMin(hours.close) : 1200;
  const height = (close0 - open0) * PX;
  const marks = [];
  for (let m = Math.ceil(open0 / 60) * 60; m <= close0; m += 60) marks.push(m);
  const nowLine = date === now.date && stamp(now.date, now.time) >= stamp(date, toHHMM(open0)) && toMin(now.time) <= close0 ? (toMin(now.time) - open0) * PX : null;
  const mSel = mobileStylist && cols.some((c) => c.st === mobileStylist) ? mobileStylist : cols[0]?.st;

  const clickCell = (st, shift, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const min = open0 + Math.floor((e.clientY - rect.top) / PX / 15) * 15;
    if (min < toMin(shift.start) || min >= toMin(shift.end)) return api.notify(`${st} is off shift then`, "error"); // shaded time (W6)
    if (stamp(date, toHHMM(min)) < nowStamp) return api.notify("That time has already passed — pick a later time", "error");
    setBooking({ stylist: st, date, start: toHHMM(min) });
  };

  return (
    <Shell
      title="Day view"
      subtitle={`${branch.name} · ${branch.address}`}
      actions={<Button variant="accent" icon={Plus} onClick={() => setBooking({ date })}>New booking</Button>}
    >
      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-lg bg-white p-1 border border-line">
          {/* 32px buttons with a 48px tap area on touch screens (touch-hit) */}
          <button aria-label="Previous day" onClick={() => setDate(addDays(date, -1))} className="focus-ring touch-hit grid h-8 w-8 place-items-center rounded-lg hover:bg-panel"><ChevronLeft size={16} /></button>
          <span className="flex items-center gap-2 px-2 text-sm font-medium"><CalendarDays size={16} className="text-muted" /> {fmtDateLong(date)}</span>
          <button aria-label="Next day" onClick={() => setDate(addDays(date, 1))} className="focus-ring touch-hit grid h-8 w-8 place-items-center rounded-lg hover:bg-panel"><ChevronRight size={16} /></button>
        </div>
        {date !== now.date && <Button variant="soft" onClick={() => setDate(now.date)}>Back to today</Button>}
        <span className="inline-flex items-center gap-2 py-1 pl-1 pr-3 text-sm text-muted">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-accent-soft text-xs font-medium text-accent">{activeCount}</span>
          still booked
        </span>
        <button onClick={() => setHide(!hide)} className="focus-ring touch-hit ml-auto inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-panel">
          {hide ? <EyeOff size={16} /> : <Eye size={16} />} {hide ? "Cancelled and moved hidden" : "Showing all states"}
        </button>
      </div>

      {closure || !hours ? (
        <Empty icon={Moon} title={closure ? `Closed: ${closure.label}` : `${branch.name} is closed on ${fmtDate(date).slice(0, 3)}days`}>
          {closure ? "Bookings already made for this day are listed under Needs action. Nothing is cancelled automatically." : "Choose another day."}
        </Empty>
      ) : !cols.length ? (
        <Empty title={`No stylists on shift at ${branch.name} today.`} />
      ) : (
        <>
          {/* Desktop / tablet grid */}
          <div className="card hidden overflow-hidden p-4 md:block">
            <div className="scroll-thin overflow-x-auto">
              {/* pb-3: room for the last hour label, which sits half below the grid's last line (no stray inner scrollbar) */}
              <div className="grid min-w-[560px] gap-3 pb-3" style={{ gridTemplateColumns: `52px repeat(${cols.length}, minmax(220px, 1fr))` }}>
                <div />
                {cols.map(({ st, shift, absence }) => (
                  <div key={st} className="flex items-center gap-3 rounded-2xl bg-panel px-3 py-3">
                    <Avatar name={st} size="sm" />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{st}</div>
                      <div className="label">{absence ? `Absent (${absence.reason})` : `On shift ${t(shift.start)}–${t(shift.end)}`}</div>
                    </div>
                    <span className="pill-badge">{appts.filter((x) => x.stylist === st && ACTIVE.includes(x.state)).length}</span>
                  </div>
                ))}

                {/* time axis */}
                <div className="relative" style={{ height }}>
                  {marks.map((m) => (
                    <div key={m} className="absolute -translate-y-1/2 text-xs text-muted" style={{ top: (m - open0) * PX }}>{t(toHHMM(m))}</div>
                  ))}
                </div>
                {cols.map(({ st, shift, absence }) => {
                  const sS = toMin(shift.start), sE = toMin(shift.end);
                  return (
                    <div
                      key={st}
                      className={`relative rounded-2xl ${absence ? "" : "cursor-copy"}`}
                      style={{ height }}
                      onClick={(e) => !absence && e.target === e.currentTarget && clickCell(st, shift, e)}
                      title={absence ? "" : "Click a free time to book"}
                    >
                      {marks.map((m) => <div key={m} className="pointer-events-none absolute inset-x-0 h-px bg-line" style={{ top: (m - open0) * PX }} />)}
                      {/* off-shift shading */}
                      {sS > open0 && <Shade top={0} h={(sS - open0) * PX} label="Off shift" />}
                      {sE < close0 && <Shade top={(sE - open0) * PX} h={(close0 - sE) * PX} label={`Off shift (branch open until ${t(hours.close)})`} />}
                      {absence && <Shade top={0} h={height} label={`${st} absent — ${absence.reason}`} />}
                      {/* BRK-1: breaks are grey blocks; nobody can be booked then. Only "Break" and the stylist are shown. */}
                      {breaksOn(db, st, date).map((b) => (
                        <div
                          key={b.id}
                          onClick={() => api.notify(`${st} is on a break then`, "error")}
                          title={`Break · ${st}`}
                          className="absolute inset-x-1.5 grid place-items-center overflow-hidden rounded-2xl bg-neutral-soft text-xs font-medium text-neutral"
                          style={{ top: (toMin(b.start) - open0) * PX + 2, height: Math.max(b.minutes * PX - 4, 18) }}
                        >
                          Break · {st}
                        </div>
                      ))}
                      {(() => {
                        const mine = appts.filter((x) => x.stylist === st).map((x) => ({
                          x, id: x.id, active: ACTIVE.includes(x.state),
                          top: (toMin(x.start) - open0) * PX + 2, h: Math.max(apptMinutes(db, x) * PX - 4, 34),
                        }));
                        const lanes = laneLayout(mine);
                        return mine.map(({ x, top, h }) => {
                          const c = db.customers.find((k) => k.id === x.customer);
                          const svc = db.services.find((k) => k.id === x.service);
                          const short = h < 46;   // a 20- or 30-minute block: one line, name truncated, time always whole
                          const state = ({ booked: "Booked", completed: "Completed", cancelled: "Cancelled", no_show: "No-show", rescheduled: "Moved" })[x.state];
                          const { lane, lanes: n } = lanes.get(x.id);
                          // n lanes share the column (6px in from each side, GAP between them)
                          const w = `(100% - 12px - ${(n - 1) * GAP}px) / ${n}`;
                          const time = `${t(x.start)}–${t(endOf(db, x))}`;
                          return (
                            <button
                              key={x.id}
                              onClick={() => setOpen(x.id)}
                              title={`${c.name}${x.walkIn ? " (walk-in)" : ""}${c.demo ? " · Demo" : ""} · ${time} · ${svc.name} · ${state}`}
                              className={`@container focus-ring absolute overflow-hidden rounded-md border-l-[3px] border-current/40 text-left shadow-xs transition-shadow hover:shadow-md pill-${x.state} ${short ? "px-3 py-1.5" : "p-3"} ${ACTIVE.includes(x.state) ? "" : "opacity-70"}`}
                              style={{ top, height: h, left: `calc(6px + ${lane} * (${w} + ${GAP}px))`, width: `calc(${w})`, display: "block" }}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="min-w-0 truncate text-sm font-medium text-ink">{c.name}{x.walkIn ? " (walk-in)" : ""}</span>
                                {/* short blocks keep the Demo tag when the column is wide enough (UI recheck 2026-12-05) */}
                                {short ? (c.demo && <span className="hidden shrink-0 @[16rem]:inline-flex"><DemoTag show /></span>) : <DemoTag show={c.demo} />}
                                {/* a narrow lane gives the name the whole line; the time moves to the second line */}
                                <span className={`ml-auto shrink-0 whitespace-nowrap text-xs text-ink/60 ${n > 1 ? "hidden @[11rem]:inline" : ""}`}>{time}</span>
                              </div>
                              {!short && (
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink/70">
                                  {/* narrow lane: time and state (the service name would wrap out of sight) */}
                                  {n > 1 && <span className="@[11rem]:hidden">{time}</span>}
                                  <span className={n > 1 ? "hidden @[11rem]:inline" : ""}>{svc.name} ·</span>
                                  <b className="font-medium">{state}</b>
                                  <SourceTag source={x.source} />
                                </div>
                              )}
                            </button>
                          );
                        });
                      })()}
                      {nowLine != null && (
                        <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: nowLine }}>
                          <span className="h-2 w-2 rounded-full bg-danger-solid" />
                          <span className="h-px flex-1 bg-danger-solid" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
              Legend:{" "}
              {["booked", "completed", "cancelled", "no_show", "rescheduled"].map((s) => (
                <span key={s} className="inline-flex items-center gap-2">
                  <span className={`pill-${s} h-3 w-3 rounded-full`} />
                  {STATE_LABEL[s]}
                </span>
              ))}
              <span className="ml-auto">Click a free time to book · times are branch-local</span>
            </div>
          </div>

          {/* Phone agenda (375 px) */}
          <div className="md:hidden">
            {/* py-2 (offset by -mt-2 / mb-1): the sideways scroller would otherwise cut off the chips' 44px tap areas */}
            <div className="-mt-2 mb-1 flex gap-2 overflow-x-auto py-2">
              {cols.map(({ st }) => (
                <button key={st} onClick={() => setMobileStylist(st)} className={`focus-ring touch-hit flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm ${mSel === st ? "bg-accent text-white shadow-btn" : "bg-white shadow-xs"}`}>
                  <Avatar name={st} size="xs" /> {st}
                </button>
              ))}
            </div>
            {cols.filter((c) => c.st === mSel).map(({ st, shift, absence }) => {
              const list = appts.filter((x) => x.stylist === st).sort((p, q) => toMin(p.start) - toMin(q.start));
              return (
                <div key={st} className="card space-y-2 p-3">
                  <div className="label px-1">{absence ? `Absent (${absence.reason})` : `On shift ${t(shift.start)}–${t(shift.end)}`}</div>
                  {breaksOn(db, st, date).map((b) => (
                    <div key={b.id} className="flex items-center gap-3 rounded-2xl bg-neutral-soft p-3 text-neutral">
                      <div className="w-16 text-xs font-medium">{t(b.start)}<div className="font-normal">{t(breakEnd(b))}</div></div>
                      <div className="text-sm font-medium">Break · {st}</div>
                    </div>
                  ))}
                  {list.map((x) => {
                    const c = db.customers.find((k) => k.id === x.customer);
                    const svc = db.services.find((k) => k.id === x.service);
                    return (
                      <button key={x.id} onClick={() => setOpen(x.id)} className="flex w-full items-center gap-3 rounded-2xl bg-panel p-3 text-left">
                        <div className="w-16 text-xs font-medium">{t(x.start)}<div className="font-normal text-muted">{t(endOf(db, x))}</div></div>
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-2"><span className="truncate text-sm font-medium">{c.name}</span><DemoTag show={c.demo} /></div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">{svc.name} <SourceTag source={x.source} /></div>
                        </div>
                        <StatePill state={x.state} />
                      </button>
                    );
                  })}
                  {!list.length && <div className="px-1 py-4 text-center text-sm text-muted">No bookings.</div>}
                  {!absence && stamp(date, shift.end) > nowStamp && (
                    <Button variant="soft" icon={Plus} className="w-full" onClick={() => setBooking({ stylist: st, date })}>Book {st}</Button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {booking && <BookingModal initial={{ ...booking, branch: branchId }} onClose={() => setBooking(null)} />}
      {open && <AppointmentPanel key={open} apptId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </Shell>
  );
}

function Shade({ top, h, label }) {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 grid place-items-center rounded-2xl bg-[repeating-linear-gradient(135deg,#eceef6_0,#eceef6_6px,#f3f4fc_6px,#f3f4fc_12px)] text-xs text-muted"
      style={{ top, height: h }}
    >
      {h > 24 && label}
    </div>
  );
}
