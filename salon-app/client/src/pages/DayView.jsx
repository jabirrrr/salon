import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Eye, EyeOff, Moon } from "lucide-react";
import Shell from "../components/Shell.jsx";
import BookingModal from "../components/BookingModal.jsx";
import AppointmentPanel from "../components/AppointmentPanel.jsx";
import { useStore } from "../store.jsx";
import { absenceOn, ACTIVE, breakEnd, breaksOn, closureOn, endOf, apptMinutes, hoursOn, shiftOn, stylistsAt } from "../lib/rules.js";
import { addDays, fmtDate, fmtDateLong, stamp, toHHMM, toMin } from "../lib/time.js";
import { Avatar, Button, DemoTag, Empty, SourceTag, StatePill, STATE_LABEL } from "../components/ui.jsx";

const PX = 1.3; // pixels per minute
// A strong stripe per state on the pastel booking cards (the state is also written on the card)
const STATE_BAR = { booked: "bg-info-solid", completed: "bg-success-solid", cancelled: "bg-neutral-solid", no_show: "bg-warning-solid", rescheduled: "bg-progress-solid" };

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
      actions={<Button variant="accent" icon={Plus} className="max-md:!hidden" onClick={() => setBooking({ date })}>New booking</Button>}
    >
      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex max-w-full items-center gap-0.5 rounded-xl border border-line bg-surface p-0.5">
          <button aria-label="Previous day" onClick={() => setDate(addDays(date, -1))} className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-panel hover:text-ink md:h-10 md:w-10"><ChevronLeft size={18} strokeWidth={1.75} /></button>
          <span className="flex min-w-0 items-center gap-2 px-2 text-sm font-semibold"><CalendarDays size={16} strokeWidth={1.75} className="shrink-0 text-accent-ink" aria-hidden="true" /> <span className="truncate">{fmtDateLong(date)}</span></span>
          <button aria-label="Next day" onClick={() => setDate(addDays(date, 1))} className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-panel hover:text-ink md:h-10 md:w-10"><ChevronRight size={18} strokeWidth={1.75} /></button>
        </div>
        {date !== now.date && <Button variant="secondary" onClick={() => setDate(now.date)}>Back to today</Button>}
        <span className="inline-flex items-center gap-2 py-1 pl-1 pr-3 text-sm text-muted">
          <span className="grid h-7 min-w-7 place-items-center rounded-full bg-accent-soft px-1.5 text-xs font-semibold text-accent-ink">{activeCount}</span>
          still booked
        </span>
        <button onClick={() => setHide(!hide)} aria-pressed={!hide} className="focus-ring ml-auto inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-muted transition-colors hover:bg-panel hover:text-ink md:min-h-10">
          {hide ? <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" /> : <Eye size={16} strokeWidth={1.75} aria-hidden="true" />} {hide ? "Cancelled and moved hidden" : "Showing all states"}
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
              <div className="grid min-w-[560px] gap-3 pb-3 pt-1" style={{ gridTemplateColumns: `52px repeat(${cols.length}, minmax(220px, 1fr))` }}>
                <div />
                {cols.map(({ st, shift, absence }) => (
                  <div key={st} className="sticky top-0 flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
                    <Avatar name={st} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{st}</div>
                      <div className="label">{absence ? `Absent (${absence.reason})` : `On shift ${t(shift.start)}–${t(shift.end)}`}</div>
                    </div>
                    <span className="pill-badge">{appts.filter((x) => x.stylist === st && ACTIVE.includes(x.state)).length}</span>
                  </div>
                ))}

                {/* time axis */}
                <div className="relative" style={{ height }}>
                  {marks.map((m) => (
                    <div key={m} className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-[11px] font-medium text-muted" style={{ top: (m - open0) * PX }}>{t(toHHMM(m))}</div>
                  ))}
                </div>
                {cols.map(({ st, shift, absence }) => {
                  const sS = toMin(shift.start), sE = toMin(shift.end);
                  return (
                    <div
                      key={st}
                      className={`relative rounded-xl ${absence ? "" : "cursor-copy hover:bg-panel/50"}`}
                      style={{ height }}
                      onClick={(e) => !absence && e.target === e.currentTarget && clickCell(st, shift, e)}
                      title={absence ? "" : "Click a free time to book"}
                    >
                      {marks.map((m) => <div key={m} className="pointer-events-none absolute inset-x-0 h-px bg-line/80" style={{ top: (m - open0) * PX }} />)}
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
                          className="absolute inset-x-1.5 grid place-items-center overflow-hidden rounded-lg border border-dashed border-line-strong bg-neutral-soft text-xs font-medium text-neutral"
                          style={{ top: (toMin(b.start) - open0) * PX + 2, height: Math.max(b.minutes * PX - 4, 18) }}
                        >
                          Break · {st}
                        </div>
                      ))}
                      {appts.filter((x) => x.stylist === st).sort((p, q) => toMin(p.start) - toMin(q.start)).map((x) => {
                        const c = db.customers.find((k) => k.id === x.customer);
                        const svc = db.services.find((k) => k.id === x.service);
                        const top = (toMin(x.start) - open0) * PX;
                        const h = Math.max(apptMinutes(db, x) * PX - 4, 34);
                        return (
                          <button
                            key={x.id}
                            onClick={() => setOpen(x.id)}
                            className={`focus-ring absolute inset-x-1.5 overflow-hidden rounded-lg py-2 pl-3.5 pr-2.5 text-left shadow-[0_1px_2px_rgb(29_34_51/.06)] ring-1 ring-inset ring-white/70 transition-shadow hover:shadow-md pill-${x.state} ${ACTIVE.includes(x.state) ? "" : "opacity-75"}`}
                            style={{ top: top + 2, height: h, display: "block" }}
                          >
                            <span className={`absolute inset-y-1.5 left-1.5 w-[3px] rounded-full ${STATE_BAR[x.state] ?? "bg-info-solid"}`} aria-hidden="true" />
                            <div className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-semibold text-ink">{c.name}{x.walkIn ? " (walk-in)" : ""}</span><DemoTag show={c.demo} />
                              <span className="ml-auto shrink-0 text-[11px] font-medium text-ink/70">{t(x.start)}–{t(endOf(db, x))}</span>
                            </div>
                            {h >= 46 && (
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink/75">
                                <span className="truncate">{svc.name}</span> · <b className="font-semibold">{({ booked: "Booked", completed: "Completed", cancelled: "Cancelled", no_show: "No-show", rescheduled: "Moved" })[x.state]}</b>
                                <SourceTag source={x.source} />
                              </div>
                            )}
                          </button>
                        );
                      })}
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
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3 text-xs text-muted">
              Legend:{" "}
              {["booked", "completed", "cancelled", "no_show", "rescheduled"].map((s) => (
                <span key={s} className={`pill pill-${s}`}>
                  <span className={`h-2 w-2 rounded-full ${STATE_BAR[s]}`} aria-hidden="true" />
                  {STATE_LABEL[s]}
                </span>
              ))}
              <span className="ml-auto">Click a free time to book · times are branch-local</span>
            </div>
          </div>

          {/* Phone agenda (375 px) */}
          <div className="pb-20 md:hidden">
            <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Stylist">
              {cols.map(({ st }) => (
                <button key={st} role="tab" aria-selected={mSel === st} onClick={() => setMobileStylist(st)}
                  className={`focus-ring flex min-h-11 shrink-0 items-center gap-2 rounded-full border py-1 pl-1.5 pr-3.5 text-sm font-medium transition-colors ${mSel === st ? "border-accent/40 bg-accent-soft text-accent-ink" : "border-line bg-surface text-ink"}`}>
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
                    <div key={b.id} className="flex items-center gap-3 rounded-xl border border-dashed border-line-strong bg-neutral-soft p-3 text-neutral">
                      <div className="w-16 text-xs font-medium">{t(b.start)}<div className="font-normal">{t(breakEnd(b))}</div></div>
                      <div className="text-sm font-medium">Break · {st}</div>
                    </div>
                  ))}
                  {list.map((x) => {
                    const c = db.customers.find((k) => k.id === x.customer);
                    const svc = db.services.find((k) => k.id === x.service);
                    return (
                      <button key={x.id} onClick={() => setOpen(x.id)} className={`focus-ring relative flex min-h-14 w-full items-center gap-3 rounded-xl py-3 pl-4 pr-3 text-left pill-${x.state} ${ACTIVE.includes(x.state) ? "" : "opacity-80"}`}>
                        <span className={`absolute inset-y-2 left-1.5 w-[3px] rounded-full ${STATE_BAR[x.state] ?? "bg-info-solid"}`} aria-hidden="true" />
                        <div className="w-14 shrink-0 text-xs font-semibold text-ink">{t(x.start)}<div className="font-normal text-ink/70">{t(endOf(db, x))}</div></div>
                        <div className="min-w-0 flex-1">
                          <div className="break-words text-sm font-semibold leading-5 text-ink">{c.name}</div>
                          <div className="text-xs text-ink/75">{svc.name}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-surface/80 px-2 py-0.5 text-xs font-semibold">{STATE_LABEL[x.state]}</span>
                            <SourceTag source={x.source} /><DemoTag show={c.demo} />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {!list.length && <div className="px-1 py-4 text-center text-sm text-muted">No bookings.</div>}
                  {!absence && stamp(date, shift.end) > nowStamp && (
                    <Button variant="secondary" icon={Plus} className="w-full" onClick={() => setBooking({ stylist: st, date })}>Book {st}</Button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Phones: New booking stays in reach above the bottom bar */}
      {!booking && !open && (
        <button onClick={() => setBooking({ date })} aria-label="New booking"
          className="focus-ring fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-20 inline-flex h-14 items-center gap-2 rounded-2xl bg-accent px-5 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgb(79_92_229/.55)] transition-colors hover:bg-accent-hover active:bg-accent-pressed md:hidden">
          <Plus size={20} strokeWidth={2} aria-hidden="true" /> New booking
        </button>
      )}
      {booking && <BookingModal initial={{ ...booking, branch: branchId }} onClose={() => setBooking(null)} />}
      {open && <AppointmentPanel key={open} apptId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </Shell>
  );
}

function Shade({ top, h, label }) {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 grid place-items-center rounded-xl bg-[repeating-linear-gradient(135deg,#eef0f5_0,#eef0f5_6px,#f7f8fc_6px,#f7f8fc_12px)] text-xs text-muted"
      style={{ top, height: h }}
    >
      {h > 24 && label}
    </div>
  );
}
