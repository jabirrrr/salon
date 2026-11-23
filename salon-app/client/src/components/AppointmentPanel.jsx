import { useEffect, useMemo, useState } from "react";
import { X, Star, Clock3, MapPin, Scissors, History, CalendarClock, Ban, UserX, CheckCheck, StickyNote, AlertTriangle } from "lucide-react";
import { useStore } from "../store.jsx";
import { endOf, isLate, hoursOn, stylistsAt, ERRORS, checkBooking, canTransition } from "../lib/rules.js";
import { fmtDate, fmtDateLong, fmtIso, fmtPhone, rupees, stamp, toHHMM, toMin } from "../lib/time.js";
import { Avatar, Button, ErrorNote, Field, inputCls, SourceTag, StatePill } from "./ui.jsx";

// W8 Appointment detail + cancel, and W9 Reschedule (same branch only, reason required).
export default function AppointmentPanel({ apptId, onClose, onOpen }) {
  const { db, user, api, t, tBoth, nowStamp } = useStore();
  const appt = db.appointments.find((x) => x.id === apptId);
  const [mode, setMode] = useState(null); // "cancel" | "move"
  const [result, setResult] = useState(null);
  const [cancelBy, setCancelBy] = useState("customer");
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState(null); // status log from GET /api/appointments/:id/history
  useEffect(() => {
    let live = true;
    api.history(apptId).then((r) => { if (live) setEvents(r.ok ? r.data : null); });
    return () => { live = false; };
    // reload the log when the booking's state changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apptId, appt?.state]);
  const [move, setMove] = useState({ date: appt?.date, start: appt?.start, stylist: appt?.stylist, reason: "", note: "" });
  const times = useMemo(() => {
    const h = appt && hoursOn(db, appt.branch, move.date);
    if (!h) return [];
    const out = [];
    for (let m = toMin(h.open); m < toMin(h.close); m += 15) out.push(toHHMM(m));
    return out;
  }, [db, appt, move.date]);
  if (!appt) return null;

  const c = db.customers.find((x) => x.id === appt.customer);
  const svc = db.services.find((x) => x.id === appt.service);
  const br = db.branches.find((x) => x.id === appt.branch);
  const creator = appt.source === "whatsapp" && !appt.createdBy ? "WhatsApp bot" : appt.createdBy;
  const late = isLate(db, appt);
  // Which actions the rules allow right now (D2) — blocked ones are greyed out with the reason.
  const allowed = Object.fromEntries(["move", "cancel", "no_show", "complete"].map((a) => [a, canTransition(db, appt, a)]));
  const why = (a) => (allowed[a].ok ? undefined : ERRORS[allowed[a].code]?.staff);
  const started = !allowed.cancel.ok && allowed.cancel.code === "CANCEL_AFTER_START";

  const act = async (action) => {
    if (busy) return;
    setBusy(true);
    const r = await api.setState(appt.id, action, action === "cancel" ? { by: cancelBy } : {});
    setBusy(false);
    setResult(r);
    if (r.ok) {
      api.notify({ cancel: "Booking cancelled", no_show: "Marked as no-show", complete: "Marked as completed" }[action]);
      setMode(null);
    }
  };
  const doMove = async () => {
    if (busy) return;
    if (!move.reason) return setResult({ ok: false, code: "VALIDATION_FAILED", message: "Choose who asked for the move." });
    setBusy(true);
    const r = await api.move(appt.id, { date: move.date, start: move.start, stylist: move.stylist }, move.reason, move.note);
    setBusy(false);
    setResult(r);
    if (r.ok) {
      api.notify(`Moved to ${fmtDate(move.date)} ${t(move.start)}`);
      onOpen?.(r.id);
    }
  };
  const moveCheck = mode === "move" ? checkBooking(db, user, { org: appt.org, branch: appt.branch, service: appt.service, customer: appt.customer, door: "desk", excludeId: appt.id, ...move }) : null;

  const history = [
    { icon: CalendarClock, text: `Created by ${creator} (${appt.source === "whatsapp" ? "WhatsApp" : "Desk"})${appt.createdAt ? ` · ${fmtIso(appt.createdAt)}` : ""}` },
    appt.replaces && { icon: History, text: `Replaces ${appt.replaces} (moved)`, link: appt.replaces },
    appt.cancel && { icon: Ban, text: `Cancelled by ${appt.cancel.by === "salon" ? "the salon" : "the customer"} · ${fmtIso(appt.cancel.at)}${appt.cancel.note ? ` · ${appt.cancel.note}` : ""}` },
    appt.movedTo && { icon: History, text: `Moved (${appt.moveReason === "salon_initiated" ? "salon asked" : "customer asked"}) → ${appt.movedTo}${appt.moveNote ? ` · "${appt.moveNote}"` : ""}`, link: appt.movedTo },
    appt.state === "completed" && { icon: CheckCheck, text: "Completed" },
    appt.state === "no_show" && { icon: UserX, text: "Marked no-show" },
    appt.rating && { icon: Star, text: `Rated ${appt.rating.stars}★${appt.rating.comment ? ` · "${appt.rating.comment}"` : ""} (internal only)` },
  ].filter(Boolean);

  return (
    <div className="fixed inset-0 z-[55] flex justify-end bg-[#16162e]/15" onMouseDown={onClose}>
      <aside
        role="dialog"
        aria-label={`Booking ${appt.id}`}
        onMouseDown={(e) => e.stopPropagation()}
        className="slide scroll-thin m-0 h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl sm:m-3 sm:h-[calc(100%-1.5rem)] sm:rounded-[1.75rem]"
      >
        <div className="flex items-start gap-4">
          <Avatar name={c.name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="text-xl font-semibold">{c.name}</div>
            <div className="text-sm text-muted">{fmtPhone(c.phone)}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatePill state={appt.state} />
              <SourceTag source={appt.source} />
              {late && <span className="pill pill-needs">Late cancel</span>}
              <span className="font-mono text-[10px] text-muted">{appt.id}</span>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="focus-ring grid h-9 w-9 place-items-center rounded-full bg-panel"><X size={16} /></button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 rounded-[1.25rem] bg-panel p-4 text-sm">
          <Info icon={Clock3} label="When" value={`${fmtDateLong(appt.date)}`} sub={`${t(appt.start)}–${t(endOf(db, appt))}`} />
          <Info icon={MapPin} label="Branch" value={br.name} sub={br.area} />
          <Info icon={Scissors} label="Service" value={svc.name} sub={`${svc.minutes} min · ${rupees(appt.price ?? svc.price)}`} />
          <Info icon={Avatar} label="Stylist" value={appt.stylist ?? "—"} />
        </div>

        {c.note && (
          <div className="mt-4 rounded-[1.25rem] border border-line p-4">
            <div className="label mb-1 flex items-center gap-1.5"><StickyNote size={13} /> Style note ({c.note.by})</div>
            <div className="text-sm">{c.note.text}</div>
          </div>
        )}

        <div className="mt-5">
          <div className="mb-2 text-sm font-semibold">History</div>
          <ol className="space-y-2">
            {history.map((h, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><h.icon size={13} /></span>
                <span>
                  {h.text}{" "}
                  {h.link && db.appointments.some((x) => x.id === h.link) && (
                    <button className="text-xs text-accent hover:underline" onClick={() => onOpen?.(h.link)}>Open</button>
                  )}
                </span>
              </li>
            ))}
          </ol>
          {events?.length > 0 && (
            <div className="mt-3 rounded-2xl bg-panel px-3 py-2.5">
              <div className="label mb-1">Status log (from the server)</div>
              <ol className="space-y-1 text-xs">
                {events.map((e) => (
                  <li key={e.seq} className="flex gap-2">
                    <span className="text-muted">{fmtStamp(e.at)}</span>
                    <span>{e.from_status ? `${e.from_status} → ${e.to_status}` : e.to_status}{e.note && e.note !== "seed" ? ` · ${e.note}` : ""}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        {appt.state === "booked" && (
          <div className="mt-6 border-t border-line pt-5">
            {!mode && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="soft" icon={CalendarClock} disabled={!allowed.move.ok} title={why("move")} onClick={() => { setMode("move"); setResult(null); }}>Move</Button>
                  <Button variant="danger" icon={Ban} disabled={!allowed.cancel.ok} title={why("cancel")} onClick={() => { setMode("cancel"); setResult(null); }}>Cancel</Button>
                  <Button variant="soft" icon={UserX} disabled={busy || !allowed.no_show.ok} title={why("no_show")} onClick={() => act("no_show")}>No-show</Button>
                  <Button variant="soft" icon={CheckCheck} disabled={busy || !allowed.complete.ok} title={why("complete")} onClick={() => act("complete")}>Completed</Button>
                </div>
                <p className="mt-2 text-[11px] text-muted">
                  {!started
                    ? `No-show unlocks at the start (${fmtDate(appt.date)}, ${t(appt.start)}); Completed when it ends (${t(endOf(db, appt))}).`
                    : allowed.complete.ok
                      ? "This appointment has ended: mark it completed or no-show. It can't be moved or cancelled any more."
                      : `This appointment has started: it can be marked no-show now, and completed when it ends (${t(endOf(db, appt))}). It can't be moved or cancelled.`}
                </p>
              </>
            )}
            {mode === "cancel" && (
              <div className="space-y-3">
                <div className="text-sm font-semibold">Cancel this booking?</div>
                <div className="grid grid-cols-2 gap-2">
                  {[["customer", "Customer asked"], ["salon", "Salon cancelled"]].map(([v, l]) => (
                    <button key={v} onClick={() => setCancelBy(v)} className={`rounded-2xl px-3 py-2.5 text-sm ring-1 ${cancelBy === v ? "bg-ink text-white ring-ink" : "ring-line hover:bg-panel"}`}>{l}</button>
                  ))}
                </div>
                <p className="text-xs text-muted">A customer cancel less than 24 h before the start counts as late. A salon cancel is never late.</p>
                <div className="flex justify-end gap-2">
                  <Button variant="soft" onClick={() => setMode(null)}>Keep booking</Button>
                  <Button variant="danger" disabled={busy} onClick={() => act("cancel")}>Cancel booking</Button>
                </div>
              </div>
            )}
            {mode === "move" && (
              <div className="space-y-3">
                <div className="text-sm font-semibold">Move to another time <span className="font-normal text-muted">· same branch only</span></div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Date"><input type="date" value={move.date} onChange={(e) => setMove({ ...move, date: e.target.value })} className={inputCls} /></Field>
                  <Field label="Time">
                    <select value={move.start} onChange={(e) => setMove({ ...move, start: e.target.value })} className={inputCls}>
                      {!times.includes(move.start) && <option value={move.start}>{tBoth(move.start)}</option>}
                      {times.map((x) => <option key={x} value={x} disabled={stamp(move.date, x) < nowStamp}>{tBoth(x)}</option>)}
                    </select>
                  </Field>
                  <Field label="Stylist">
                    <select value={move.stylist} onChange={(e) => setMove({ ...move, stylist: e.target.value })} className={inputCls}>
                      {stylistsAt(db, appt.branch).map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </Field>
                  <Field label="Who asked? (required)">
                    <select value={move.reason} onChange={(e) => setMove({ ...move, reason: e.target.value })} className={inputCls}>
                      <option value="">Choose…</option>
                      <option value="customer">Customer</option>
                      <option value="salon_initiated">Salon</option>
                    </select>
                  </Field>
                </div>
                <Field label="Note (optional)"><input value={move.note} onChange={(e) => setMove({ ...move, note: e.target.value })} className={inputCls} /></Field>
                {moveCheck && !moveCheck.ok && (
                  <div className="flex items-center gap-2 text-xs text-[#9f1d3a]"><AlertTriangle size={13} /> {ERRORS[moveCheck.code]?.staff} <span className="font-mono opacity-70">{moveCheck.code}</span></div>
                )}
                <div className="flex justify-end gap-2">
                  <Button variant="soft" onClick={() => setMode(null)}>Back</Button>
                  <Button disabled={busy} onClick={doMove}>Move booking</Button>
                </div>
              </div>
            )}
            <ErrorNote result={result} />
          </div>
        )}
      </aside>
    </div>
  );
}

// Server timestamps are UTC instants; show them in the branch's time zone (Asia/Kolkata in the seed).
function fmtStamp(at) {
  try {
    return new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  } catch {
    return String(at);
  }
}

function Info({ icon: Icon, label, value, sub }) {
  return (
    <div>
      <div className="label flex items-center gap-1">{Icon !== Avatar && <Icon size={12} />}{label}</div>
      <div className="font-medium">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  );
}
