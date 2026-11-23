import { useState } from "react";
import { Coffee, Trash2 } from "lucide-react";
import { useStore } from "../../store.jsx";
import { absenceOn, breakEnd, breakMinutesOn, BREAK_LENGTHS, BREAK_LIMIT_MINUTES } from "../../lib/rules.js";
import { fmtDate, isoDay, stamp, toHHMM, toMin } from "../../lib/time.js";
import { Button, ErrorNote, Field, inputCls } from "../../components/ui.jsx";

// BRK-1: a stylist reports a break in advance (start on the 15-minute grid, 15–120 minutes, inside the
// shift). More than 90 minutes in a day is allowed but flagged. During a break nobody can book them.
const BREAK_ERRORS = {
  START_IN_PAST: "That time has already passed. Pick a later start.",
  STAFF_NOT_ON_SHIFT_AT_BRANCH: "The whole break must be inside your shift at that branch.",
  STAFF_ABSENT: "You're marked absent that day, so there's no shift to take a break from.",
  BREAK_OVERLAP: "You already have a break at that time.",
  VALIDATION_FAILED: "Check the date, start time and length (15 to 120 minutes, in 15-minute steps).",
};
export const breakMessage = (r) => ({
  ...r,
  message: BREAK_ERRORS[r.code] ?? (r.status === 404 ? "Reporting breaks isn't available on this server yet." : r.message),
});

export default function BreaksCard() {
  const { db, user, api, now, nowStamp, t } = useStore();
  const [date, setDate] = useState(now.date);
  const [minutes, setMinutes] = useState(30);
  const [start, setStart] = useState("");
  const [branchSel, setBranchSel] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [notice, setNotice] = useState(null);

  // The stylist's shifts that day (one per branch); the form only offers times inside one of them.
  const shifts = db.shifts.filter((s) => s.stylist === user.id && s.day === isoDay(date));
  const shift = shifts.find((s) => s.branch === branchSel) ?? shifts[0] ?? null;
  const absent = absenceOn(db, user.id, date);
  const times = [];
  if (shift && !absent)
    for (let m = toMin(shift.start); m + Number(minutes) <= toMin(shift.end); m += 15)
      if (stamp(date, toHHMM(m)) >= nowStamp) times.push(toHHMM(m));
  const startOk = times.includes(start) ? start : "";

  const used = breakMinutesOn(db, user.id, date);
  const over = used > BREAK_LIMIT_MINUTES;
  const mine = (db.breaks ?? [])
    .filter((b) => b.stylist === user.id && stamp(b.date, breakEnd(b)) > nowStamp)
    .sort((a, b) => stamp(a.date, a.start) - stamp(b.date, b.start));
  const branchName = (id) => db.branches.find((b) => b.id === id)?.name ?? id;

  const report = async () => {
    if (busy) return;
    setResult(null);
    setNotice(null);
    if (!shift) return setResult({ ok: false, code: "STAFF_NOT_ON_SHIFT_AT_BRANCH", message: "You have no shift that day." });
    if (!startOk) return setResult({ ok: false, code: "VALIDATION_FAILED", message: "Choose a start time." });
    setBusy(true);
    const r = await api.addBreak({ branch: shift.branch, date, start: startOk, minutes: Number(minutes) });
    setBusy(false);
    if (!r.ok) return setResult(breakMessage(r));
    api.notify(`Break reported: ${fmtDate(date)} ${t(startOk)}–${t(toHHMM(toMin(startOk) + Number(minutes)))}`);
    const parts = [];
    if (r.affected > 0) parts.push(`${r.affected} booking${r.affected === 1 ? "" : "s"} at that time still stand${r.affected === 1 ? "s" : ""}; the desk will see ${r.affected === 1 ? "it" : "them"}.`);
    if (r.overLimit) parts.push(`That makes ${r.minutesToday ?? "more than 90"} minutes of breaks that day, over the 90-minute limit. It is saved, and the owner and branch manager will see it flagged.`);
    if (parts.length) setNotice(parts.join(" "));
    setStart("");
  };

  const remove = async (b) => {
    const r = await api.withdrawBreak(b.id);
    api.notify(r.ok ? "Break removed" : breakMessage(r).message, r.ok ? "ok" : "error");
  };

  return (
    <section className="card p-3">
      <div className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold"><Coffee size={15} className="text-accent" /> Breaks</div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Date">
          <input type="date" value={date} min={now.date} onChange={(e) => { setDate(e.target.value); setResult(null); }} className={inputCls} />
        </Field>
        <Field label="Length">
          <select value={minutes} onChange={(e) => { setMinutes(Number(e.target.value)); setResult(null); }} className={inputCls}>
            {BREAK_LENGTHS.map((m) => <option key={m} value={m}>{m} min</option>)}
          </select>
        </Field>
        {shifts.length > 1 && (
          <Field label="Branch">
            <select value={shift?.branch ?? ""} onChange={(e) => { setBranchSel(e.target.value); setResult(null); }} className={inputCls}>
              {shifts.map((s) => <option key={s.branch} value={s.branch}>{branchName(s.branch)}</option>)}
            </select>
          </Field>
        )}
        <Field label="Start time">
          <select value={startOk} onChange={(e) => { setStart(e.target.value); setResult(null); }} className={inputCls} disabled={!times.length}>
            <option value="">{times.length ? "Choose…" : "No times left"}</option>
            {times.map((x) => <option key={x} value={x}>{t(x)}</option>)}
          </select>
        </Field>
      </div>
      <div className="mt-2 px-1 text-xs text-muted">
        {absent ? `You're absent that day (${absent.reason}).` : shift ? `Shift at ${branchName(shift.branch)}: ${t(shift.start)}–${t(shift.end)}` : "No shift that day."}
      </div>
      <div className={`mt-1 px-1 text-xs ${over ? "font-medium text-[#a1203a]" : "text-muted"}`}>
        Break time that day: {used} of {BREAK_LIMIT_MINUTES} min{over ? " — over the 90-minute limit" : ""}
      </div>
      <ErrorNote result={result} />
      {notice && <div role="status" className="mt-2 rounded-2xl bg-[#fff6e8] px-3 py-2 text-xs text-[#7a4b12]">{notice}</div>}
      <div className="mt-2 flex justify-end">
        <Button onClick={report} disabled={busy || !startOk}>{busy ? "Saving…" : "Report break"}</Button>
      </div>

      {mine.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {mine.map((b) => (
            <li key={b.id} className="flex items-center gap-2 rounded-2xl bg-panel px-3 py-2 text-xs">
              <span className="font-medium">{fmtDate(b.date)}</span>
              <span>{t(b.start)}–{t(breakEnd(b))}</span>
              <span className="text-muted">{branchName(b.branch)}</span>
              <button onClick={() => remove(b)} aria-label="Remove break" className="ml-auto grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-white hover:text-[#a1203a]"><Trash2 size={13} /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
