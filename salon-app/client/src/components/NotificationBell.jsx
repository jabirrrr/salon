import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, CalendarPlus, CalendarX2, CheckCircle2, ChevronRight, MessageCircle, MoveRight, TriangleAlert, UserX, Volume2, VolumeX } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { request, useStore } from "../store.jsx";
import { addDays, fmtDate, stamp } from "../lib/time.js";
import { alertSound, eventMemory, initSound, onSoundChange, playSound, setSoundOn, soundOn } from "../lib/sound.js";

// Notification bell (decision NTF-1): booking changes at my branches (a stylist: my own bookings) that someone else made,
// last 7 days, plus stylists absent today whose bookings need moving (in red, at the top).
// Checks every 20 seconds while the page is in front, every minute while the tab is in the background, and at once when
// the tab comes back. Something new plays a sound once (none for what was already there when the page opened):
// urgent = a stylist absent today, or a booking today / in the next 2 hours cancelled or moved; normal = the rest
// (new bookings, changes on other days, no-shows); never for completed visits. Urgent wins when both arrive together.
const KIND = {
  whatsapp_booking: { label: "New WhatsApp booking", icon: MessageCircle, tone: "text-success" },
  new_booking: { label: "New booking", icon: CalendarPlus, tone: "text-accent" },
  cancelled: { label: "Cancelled", icon: CalendarX2, tone: "text-danger" },
  rescheduled: { label: "Moved", icon: MoveRight, tone: "text-warning" },
  no_show: { label: "No-show", icon: UserX, tone: "text-danger" },
  completed: { label: "Completed", icon: CheckCircle2, tone: "text-success" },
};
const POLL_MS = 20_000;
const HIDDEN_POLL_MS = 60_000;
const SOON_MIN = 120;
const EMPTY = { items: [], unread: 0, urgent: { absences: [] } };

// Is this bell item urgent, by the app clock (minutes, `stamp`)? A cancel or move of a booking today or starting soon.
function isUrgentItem(n, nowDate, nowMin) {
  if (n.kind !== "cancelled" && n.kind !== "rescheduled") return false;
  const near = (d) => {
    if (!d) return false;
    if (d.date === nowDate) return true;
    const start = stamp(d.date, d.time);
    return start >= nowMin && start - nowMin <= SOON_MIN;
  };
  return near(n) || near(n.movedTo);                      // a move counts when the old or the new time is close
}

export default function NotificationBell() {
  const { t, api, user, now } = useStore();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(EMPTY);
  const [failed, setFailed] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const btn = useRef(null);
  const panel = useRef(null);
  const [pos, setPos] = useState({ top: 64, right: 16 });
  const memory = useRef(eventMemory());
  // The app clock: the store's "now" (from the last bootstrap) moved on by the time since it arrived
  const clock = useRef({ date: "", min: 0, at: 0 });
  useEffect(() => {
    if (now?.date) clock.current = { date: now.date, min: stamp(now.date, now.time), at: Date.now() };
  }, [now?.date, now?.time]);

  const load = useCallback(async () => {
    const r = await request("GET", "/notifications");
    if (!r.ok) return setFailed(true);
    const d = { ...EMPTY, ...r.data, urgent: { absences: r.data.urgent?.absences ?? [] } };
    setData(d);
    setFailed(false);
    const fresh = new Set(memory.current.fresh([...d.items.map((n) => `e${n.id}`), ...d.urgent.absences.map((a) => `a${a.id}`)]));
    if (!fresh.size) return;
    const c = clock.current;
    const nowMin = c.min + Math.floor((Date.now() - c.at) / 60000);
    const nowDate = c.date ? addDays(c.date, Math.floor((nowMin - stamp(c.date, "00:00")) / 1440)) : "";
    const items = d.items.filter((n) => fresh.has(`e${n.id}`) && n.kind !== "completed");
    const urgent = d.urgent.absences.some((a) => fresh.has(`a${a.id}`)) || items.some((n) => isUrgentItem(n, nowDate, nowMin));
    if (urgent) alertSound("urgent");
    else if (items.length) alertSound("normal");
  }, []);
  useEffect(() => {
    initSound();
    let alive = true;
    let timer = null;
    const next = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => { await load(); if (alive) next(); },
        document.visibilityState === "visible" ? POLL_MS : HIDDEN_POLL_MS);
    };
    const vis = () => { if (document.visibilityState === "visible") load(); next(); };
    load();
    next();
    document.addEventListener("visibilitychange", vis);
    return () => { alive = false; clearTimeout(timer); document.removeEventListener("visibilitychange", vis); };
  }, [load]);
  useEffect(() => onSoundChange(setSound), []);

  // Close on a click elsewhere or Escape
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (!panel.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const toggle = async () => {
    if (open) return setOpen(false);
    const r = btn.current?.getBoundingClientRect();
    // keep the panel inside the screen: its width is min(380px, 100vw - 16px), so its right edge may move left of the bell
    const width = Math.min(380, window.innerWidth - 16);
    if (r) setPos({ top: r.bottom + 8, right: Math.max(8, Math.min(window.innerWidth - r.right, window.innerWidth - 8 - width)) });
    setOpen(true);
    await load();
    const s = await request("POST", "/notifications/seen", {});
    if (s.ok) setData((d) => ({ ...d, unread: 0 }));       // the blue dots stay visible while the panel is open
  };

  const go = (n) => {
    setOpen(false);
    if (user.role === "stylist") return nav("/me");
    if (n.branchId) api.setBranch(n.branchId);
    nav("/day", { state: { date: n.date } });
  };
  const goNeeds = () => {
    setOpen(false);
    api.reload();          // the absence may be newer than what the screens loaded
    nav("/needs-action");
  };

  const absences = data.urgent.absences;
  const count = data.unread + absences.length;
  return (
    <>
      <button ref={btn} onClick={toggle} aria-label={count ? `Notifications, ${count} new` : "Notifications"} aria-expanded={open}
        className="focus-ring relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-panel md:h-10 md:w-10">
        <Bell size={18} strokeWidth={1.8} aria-hidden="true" />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger-solid px-1 text-[11px] font-semibold text-white">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>
      {open && createPortal(
        <div ref={panel} role="dialog" aria-label="Notifications" style={{ top: pos.top, right: pos.right }}
          className="rise fixed z-[60] w-[min(380px,calc(100vw-16px))] overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-lg">
          <div className="border-b border-line px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">Notifications</div>
                <div className="text-xs text-muted">Last 7 days</div>
              </div>
              <button type="button" onClick={() => setSoundOn(!sound)} aria-pressed={sound} aria-label={`Sound: ${sound ? "on" : "off"}`}
                title={sound ? "A sound plays when something new arrives. Tap to switch off." : "No sound. Tap to switch on."}
                className={`focus-ring inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${sound
                  ? "bg-accent-soft text-accent-ink hover:bg-[#e3e6ff]"
                  : "bg-surface text-muted ring-1 ring-inset ring-line hover:bg-panel hover:text-ink"}`}>
                {sound ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />} Sound: {sound ? "on" : "off"}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => playSound("normal")}
                className="focus-ring min-h-10 rounded-full px-3 text-[12px] font-medium text-ink ring-1 ring-inset ring-line hover:bg-panel">Test normal</button>
              <button type="button" onClick={() => playSound("urgent")}
                className="focus-ring min-h-10 rounded-full px-3 text-[12px] font-medium text-danger ring-1 ring-inset ring-line hover:bg-danger-soft">Test urgent</button>
            </div>
          </div>
          <div className="scroll-thin max-h-[60vh] overflow-y-auto">
            {absences.map((a) => (
              <button key={`a${a.id}`} onClick={goNeeds}
                className="focus-ring flex w-full items-start gap-3 border-b border-line bg-danger-soft px-4 py-3 text-left text-danger hover:brightness-95">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-danger-solid text-white"><TriangleAlert size={16} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{a.stylist} is absent today: {a.bookings} {a.bookings === 1 ? "booking needs" : "bookings need"} moving</span>
                  <span className="mt-0.5 inline-flex items-center gap-0.5 text-xs font-medium underline-offset-4 hover:underline">Open Needs action <ChevronRight size={14} aria-hidden="true" /></span>
                </span>
              </button>
            ))}
            {failed && <div className="px-4 py-6 text-sm text-muted">Couldn't load notifications. Try again in a moment.</div>}
            {!failed && !data.items.length && !absences.length && <div className="px-4 py-6 text-sm text-muted">Nothing new. Changes other people make to your bookings will show here.</div>}
            {data.items.map((n) => {
              const k = KIND[n.kind] ?? KIND.new_booking;
              return (
                <button key={n.id} onClick={() => go(n)}
                  className="focus-ring flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-panel">
                  <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-panel ${k.tone}`}><k.icon size={16} aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      {k.label}{n.unread && <span className="h-2 w-2 rounded-full bg-accent" aria-label="new" />}
                    </span>
                    <span className="block truncate text-sm">{n.customer} · {n.service}</span>
                    <span className="block text-xs text-muted">
                      {fmtDate(n.date)}, {t(n.time)}{n.movedTo && <> → {fmtDate(n.movedTo.date)}, {t(n.movedTo.time)}</>} · {n.branch} · {n.stylist}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
