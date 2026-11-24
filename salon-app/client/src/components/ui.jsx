import { useEffect } from "react";
import { X, CheckCircle2, AlertTriangle, Info } from "lucide-react";
import { useStore } from "../store.jsx";

const AVATAR_TONES = [
  "from-[#ffe3b5] to-[#fdebd0] text-[#884a39]",
  "from-[#f3d3b0] to-[#fbe6c8] text-[#6f3b2e]",
  "from-[#dfe8d6] to-[#f3ecd0] text-[#3f5a3a]",
  "from-[#ffd9a8] to-[#f6c9b0] text-[#7a3f2c]",
  "from-[#eadbc8] to-[#f9e0bb] text-[#5a3a2a]",
];
const tone = (key) => AVATAR_TONES[[...key].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATAR_TONES.length];

// Initials on a soft gradient — the prototype never uses photos of people (PRD §13).
export function Avatar({ name, size = "md", ring = false }) {
  const sizes = { xs: "h-6 w-6 text-[10px]", sm: "h-8 w-8 text-xs", md: "h-12 w-12 text-sm", lg: "h-16 w-16 text-lg" };
  const words = name.replace(/[^A-Za-z0-9 -]/g, "").split(/[ -]/).filter(Boolean);
  // Seed staff codes (ST1, O1) show as they are; names show their first letters.
  const initials = (words.length === 1 ? (words[0].length <= 3 ? words[0] : words[0].slice(0, 2)) : words.slice(0, 2).map((w) => w[0]).join("")).toUpperCase();
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-semibold ${sizes[size]} ${tone(name)} ${ring ? "ring-2 ring-white" : ""}`}>
      {initials}
    </span>
  );
}

export const STATE_LABEL = { booked: "Booked", completed: "Completed", cancelled: "Cancelled", no_show: "No-show", rescheduled: "Moved" };

export function StatePill({ state, badge, children }) {
  return (
    <span className={`pill pill-${state}`}>
      {children ?? STATE_LABEL[state] ?? state}
      {badge != null && <span className="pill-badge">{badge}</span>}
    </span>
  );
}

export function SourceTag({ source }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${source === "whatsapp" ? "bg-[#e3f7ec] text-[#1d6f4d]" : "bg-[#f3e6cf] text-[#6f5444]"}`}>
      {source === "whatsapp" ? "WhatsApp" : "Desk"}
    </span>
  );
}

export function Button({ variant = "primary", className = "", icon: Icon, children, ...props }) {
  const v = {
    primary: "bg-brand text-white hover:bg-[#6f3b2e]",
    accent: "bg-accent text-white hover:bg-[#6f3b2e]",
    soft: "bg-white text-ink ring-1 ring-line hover:bg-panel",
    ghost: "text-ink hover:bg-white/70",
    danger: "bg-[#ffe3e6] text-[#a1203a] hover:bg-[#ffd4da]",
  }[variant];
  return (
    <button
      type="button"
      className={`focus-ring inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium leading-none transition disabled:cursor-not-allowed disabled:opacity-40 ${v} ${className}`}
      {...props}
    >
      {Icon && <Icon size={15} strokeWidth={2} />}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, active, className = "", ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`focus-ring grid h-10 w-10 place-items-center rounded-full transition ${active ? "bg-ink text-white shadow-md" : "bg-white text-ink hover:bg-panel"} ${className}`}
      {...props}
    >
      <Icon size={17} strokeWidth={1.8} />
    </button>
  );
}

export function Modal({ title, subtitle, onClose, children, footer, wide }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#2b1810]/25 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`rise card flex max-h-[92vh] w-full flex-col !rounded-b-none sm:!rounded-b-[1.5rem] ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-5">
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Close" onClick={onClose} className="!h-9 !w-9 bg-panel" />
        </div>
        <div className="scroll-thin overflow-y-auto px-6 pb-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="label mb-1 block font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "focus-ring w-full rounded-2xl border border-line bg-panel px-3.5 py-2.5 text-sm outline-none transition focus:border-accent focus:bg-white";

export function ErrorNote({ result }) {
  if (!result || result.ok) return null;
  return (
    <div role="alert" className="mt-3 flex gap-2 rounded-2xl bg-[#fff1f2] px-3.5 py-3 text-sm text-[#9f1d3a]">
      <AlertTriangle size={17} className="mt-0.5 shrink-0" />
      <div>
        <div>{result.message}</div>
        {result.code && <div className="mt-0.5 font-mono text-[10px] opacity-70">{result.code}</div>}
      </div>
    </div>
  );
}

export function Empty({ icon: Icon = Info, title, children }) {
  return (
    <div className="grid place-items-center rounded-[1.5rem] border border-dashed border-[#d9dcef] bg-white/60 px-6 py-12 text-center">
      <Icon size={26} className="mb-3 text-muted" />
      <div className="font-medium">{title}</div>
      {children && <div className="mt-1 max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`focus-ring relative whitespace-nowrap rounded-t-2xl px-5 py-3 text-sm transition ${value === t.value ? "bg-panel font-semibold" : "text-muted hover:text-ink"}`}
        >
          {t.label}
          {t.dot && <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-[#d4572f]" />}
        </button>
      ))}
    </div>
  );
}

export function Toaster() {
  const { toasts, api } = useStore();
  useEffect(() => {
    if (!toasts.length) return;
    const t = setTimeout(() => api.dismissToast(toasts[0].id), 3200);
    return () => clearTimeout(t);
  }, [toasts, api]);
  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-[60] flex flex-col gap-2 md:bottom-6" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="rise pointer-events-auto flex items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm text-white shadow-lg">
          {t.tone === "error" ? <AlertTriangle size={16} className="text-[#ffb4c4]" /> : <CheckCircle2 size={16} className="text-[#8ef0c0]" />}
          {t.text}
          <button className="ml-2 opacity-60 hover:opacity-100" aria-label="Dismiss" onClick={() => api.dismissToast(t.id)}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

// 12h / 24h switch. Changes how every time on screen is shown; stored times stay 24-hour.
export function TimeFormatToggle({ className = "" }) {
  const { timeFmt, api } = useStore();
  return (
    <div role="radiogroup" aria-label="Time format" className={`inline-flex rounded-full bg-white p-1 text-xs shadow-sm ${className}`}>
      {[["12h", "12 h"], ["24h", "24 h"]].map(([v, label]) => (
        <button
          key={v}
          role="radio"
          aria-checked={timeFmt === v}
          onClick={() => api.setTimeFmt(v)}
          title={v === "12h" ? "Show times like 1:15 PM" : "Show times like 13:15"}
          className={`focus-ring rounded-full px-2.5 py-1 font-medium transition ${timeFmt === v ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, children }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="text-sm font-medium">{value ?? children}</div>
    </div>
  );
}
