import { useState } from "react";
import { ChevronLeft, ChevronRight, LogOut, StickyNote, Star, Pencil, UserPlus, CheckCheck } from "lucide-react";
import { useStore } from "../../store.jsx";
import { endOf, ACTIVE, absenceOn, canStylistComplete } from "../../lib/rules.js";
import BreaksCard from "./BreaksCard.jsx";
import BookingPhotos from "./BookingPhotos.jsx";
import { HAIRSTYLE_GROUPS, NOTE_MAX, hasTemplate, toggleTemplate } from "../../lib/hairstyles.js";
import { addDays, fmtDate, mondayOf, toMin } from "../../lib/time.js";
import { Avatar, Button, textareaCls, StatePill, TimeFormatToggle } from "../../components/ui.jsx";

// W11 Stylist schedule — a phone web page (375 px), not an installed app (D14).
// Own bookings at every branch; no phone numbers; notes only for own customers (PRD §13).
export default function MySchedule() {
  const { db, user, api, now, t } = useStore();
  const [completing, setCompleting] = useState(null);
  // STY-1: a stylist marks their OWN booking completed once it has started (usually right after the style note).
  const complete = async (x) => {
    if (completing) return;
    setCompleting(x.id);
    const r = await api.setState(x.id, "complete");
    setCompleting(null);
    if (r.ok) return api.notify("Marked as completed");
    const plain = {
      TOO_EARLY_TO_COMPLETE: "You can mark it completed once the appointment has started.",
      INVALID_STATE_TRANSITION: "This booking was already changed (for example by the front desk).",
      "403": "You can't mark this booking completed from here. Please ask the front desk.",
    }[r.code];
    api.notify(plain ?? r.message, "error");
  };
  const [week, setWeek] = useState(mondayOf(now.date));
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState("");
  const mine = db.appointments.filter((x) => x.stylist === user.id && ACTIVE.includes(x.state));
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(week, i));
  const rated = db.appointments.filter((x) => x.stylist === user.id && x.rating);

  const save = async (cid) => {
    if (!draft.trim()) return api.notify("Write a note first", "error");
    const r = await api.saveNote(cid, draft.trim());
    if (!r.ok) return api.notify(r.message, "error");
    api.notify("Style note saved");
    setEditing(null);
  };

  return (
    <div className="mx-auto min-h-full max-w-[420px] bg-panel/80 pb-10 md:max-w-2xl">
      <header className="sticky top-0 z-10 border-b border-line bg-surface px-4 pb-4 pt-5">
        <div className="flex items-center gap-3">
          <Avatar name={user.id} size="md" ring />
          <div className="flex-1">
            <div className="text-xs text-muted">My schedule</div>
            <div className="text-lg font-medium">{user.id}</div>
          </div>
          <TimeFormatToggle />
          <Button variant="soft" icon={LogOut} onClick={api.logout} className="!px-3">Sign out</Button>
        </div>
        <div className="mt-4 flex items-center justify-between rounded-lg bg-white/80 p-1">
          <button aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-panel"><ChevronLeft size={16} /></button>
          <span className="text-sm font-medium">Week of {fmtDate(week).slice(4)}</span>
          <button aria-label="Next week" onClick={() => setWeek(addDays(week, 7))} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-panel"><ChevronRight size={16} /></button>
        </div>
        {rated.length > 0 && (
          <div className="mt-3 flex items-center gap-2 text-xs text-neutral">
            <Star size={14} className="fill-warning-solid text-warning-solid" />
            Your rating {(rated.reduce((t, x) => t + x.rating.stars, 0) / rated.length).toFixed(1)} from {rated.length} (internal only)
          </div>
        )}
      </header>

      <div className="space-y-4 px-3 pt-4">
        <BreaksCard />
        {days.map((d) => {
          const list = mine.filter((x) => x.date === d).sort((a, b) => toMin(a.start) - toMin(b.start));
          const shift = db.shifts.find((s) => s.stylist === user.id && s.day === (((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7) + 1));
          const absent = absenceOn(db, user.id, d);
          if (!list.length && !shift) return null;
          const branchName = shift ? db.branches.find((b) => b.id === shift.branch).name : "";
          return (
            <section key={d} className="card p-3">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-sm font-medium">{fmtDate(d)}{d === now.date ? " · today" : ""}</span>
                <span className="text-xs text-muted">{absent ? `Absent (${absent.reason})` : shift ? `${branchName} ${t(shift.start)}–${t(shift.end)}` : ""}</span>
              </div>
              {list.map((x) => {
                const c = db.customers.find((k) => k.id === x.customer);
                const svc = db.services.find((k) => k.id === x.service);
                const br = db.branches.find((k) => k.id === x.branch);
                return (
                  <div key={x.id} className="mb-2 rounded-2xl bg-panel p-3">
                    <div className="flex items-start gap-3">
                      <div className="w-16 text-xs font-medium">{t(x.start)}<div className="font-normal text-muted">{t(endOf(db, x))}</div></div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{c.name}</div>
                        <div className="text-xs text-muted">{svc.name} · {br.name}</div>
                      </div>
                      <StatePill state={x.state} />
                    </div>
                    {editing === c.id ? (
                      <div className="mt-2 space-y-2">
                        <div className="scroll-thin max-h-56 space-y-2 overflow-y-auto pr-1" role="group" aria-label="Hairstyle templates">
                          {HAIRSTYLE_GROUPS.map((g) => (
                            <div key={g.category}>
                              <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">{g.category}</div>
                              <div className="flex flex-wrap gap-2">
                                {g.items.map((tp) => {
                                  const on = hasTemplate(draft, tp);
                                  return (
                                    <button key={tp.id} type="button" aria-pressed={on} onClick={() => setDraft(toggleTemplate(draft, tp))}
                                      className={`focus-ring min-h-10 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${on ? "border-accent/50 bg-accent-soft text-accent-ink" : "border-line bg-surface hover:bg-panel"}`}>
                                      {tp.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                        <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={NOTE_MAX} placeholder="Pick templates above, then add your own details. Style only: no names." className={textareaCls} />
                        <div className="flex justify-end gap-2">
                          <Button variant="soft" onClick={() => setEditing(null)}>Back</Button>
                          <Button onClick={() => save(c.id)}>Save note</Button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={() => { setEditing(c.id); setDraft(c.note?.text ?? ""); }} className="mt-2 flex w-full items-start gap-2 rounded-xl bg-white px-3 py-2 text-left text-xs">
                        {c.note ? <StickyNote size={14} className="mt-0.5 shrink-0 text-muted" /> : <UserPlus size={14} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />}
                        <span className="flex-1">{c.note ? c.note.text : <span className="font-medium text-danger">New client — add a style note</span>}</span>
                        <Pencil size={14} className="mt-0.5 text-muted" />
                      </button>
                    )}
                    {canStylistComplete(x, user.id).ok && (
                      <Button icon={CheckCheck} className="mt-2 w-full" disabled={completing === x.id} onClick={() => complete(x)}>
                        {completing === x.id ? "Saving…" : "Mark as completed"}
                      </Button>
                    )}
                    <BookingPhotos appt={x} />
                  </div>
                );
              })}
              {!list.length && <div className="px-1 py-2 text-xs text-muted">No bookings.</div>}
            </section>
          );
        })}
      </div>
      <p className="px-5 pt-4 text-center text-xs text-muted">Phone numbers are never shown here. Prototype — fictional data.</p>
    </div>
  );
}
