import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, CalendarPlus, CalendarX2, CheckCircle2, MessageCircle, MoveRight, UserX } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { request, useStore } from "../store.jsx";
import { fmtDate } from "../lib/time.js";

// Notification bell (decision NTF-1): booking changes at my branches (a stylist: my own bookings) that someone else made,
// last 7 days. Checks again every minute while the page is open, and when the tab comes back.
const KIND = {
  whatsapp_booking: { label: "New WhatsApp booking", icon: MessageCircle, tone: "text-success" },
  new_booking: { label: "New booking", icon: CalendarPlus, tone: "text-accent" },
  cancelled: { label: "Cancelled", icon: CalendarX2, tone: "text-danger" },
  rescheduled: { label: "Moved", icon: MoveRight, tone: "text-warning" },
  no_show: { label: "No-show", icon: UserX, tone: "text-danger" },
  completed: { label: "Completed", icon: CheckCircle2, tone: "text-success" },
};
const POLL_MS = 60_000;

export default function NotificationBell() {
  const { t, api, user } = useStore();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unread: 0 });
  const [failed, setFailed] = useState(false);
  const btn = useRef(null);
  const panel = useRef(null);
  const [pos, setPos] = useState({ top: 64, right: 16 });

  const load = useCallback(async () => {
    const r = await request("GET", "/notifications");
    if (r.ok) { setData(r.data); setFailed(false); } else setFailed(true);
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(() => { if (document.visibilityState === "visible") load(); }, POLL_MS);
    const vis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, [load]);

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
    if (r) setPos({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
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

  return (
    <>
      <button ref={btn} onClick={toggle} aria-label={data.unread ? `Notifications, ${data.unread} new` : "Notifications"} aria-expanded={open}
        className="focus-ring relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-panel">
        <Bell size={18} strokeWidth={1.8} aria-hidden="true" />
        {data.unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger-solid px-1 text-[11px] font-semibold text-white">
            {data.unread > 9 ? "9+" : data.unread}
          </span>
        )}
      </button>
      {open && createPortal(
        <div ref={panel} role="dialog" aria-label="Notifications" style={{ top: pos.top, right: pos.right }}
          className="rise fixed z-[60] w-[min(380px,calc(100vw-16px))] overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-[0_16px_40px_-12px_rgb(22_22_46/.35)]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="text-sm font-semibold">Notifications</div>
            <div className="text-xs text-muted">Last 7 days</div>
          </div>
          <div className="scroll-thin max-h-[60vh] overflow-y-auto">
            {failed && <div className="px-4 py-6 text-sm text-muted">Couldn't load notifications. Try again in a moment.</div>}
            {!failed && !data.items.length && <div className="px-4 py-6 text-sm text-muted">Nothing new. Changes other people make to your bookings will show here.</div>}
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
                    <span className="block text-xs text-muted">{fmtDate(n.date)}, {t(n.time)} · {n.branch} · {n.stylist}</span>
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
