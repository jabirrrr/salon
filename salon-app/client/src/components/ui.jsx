import { useEffect, useRef } from "react";
import { X, CheckCircle2, AlertTriangle, Info } from "lucide-react";
import { useStore } from "../store.jsx";

// Flat tints from the palette (no gradients); the letters meet 4.5:1 on their tint.
const AVATAR_TONES = [
  "bg-accent-soft text-accent-ink",
  "bg-info-soft text-info",
  "bg-success-soft text-success",
  "bg-warning-soft text-warning",
  "bg-progress-soft text-progress",
];
const tone = (key) => AVATAR_TONES[[...key].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATAR_TONES.length];

// Initials on a soft tint — the app never uses photos of people (PRD §13). Sizes 24 / 32 / 40 / 56 px.
export function Avatar({ name, size = "md", ring = false }) {
  const sizes = { xs: "h-6 w-6 text-xs", sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-14 w-14 text-lg" };
  const words = name.replace(/[^A-Za-z0-9 -]/g, "").split(/[ -]/).filter(Boolean);
  // Seed staff codes (ST1, O1) show as they are; names show their first letters.
  const initials = (words.length === 1 ? (words[0].length <= 3 ? words[0] : words[0].slice(0, 2)) : words.slice(0, 2).map((w) => w[0]).join("")).toUpperCase();
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center rounded-full font-medium ${sizes[size]} ${tone(name)} ${ring ? "ring-2 ring-white" : ""}`}>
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

/** Made on the WhatsApp demo page (fake demo customers): never a real customer. */
export function DemoTag({ show }) {   // only when told: real customers have no demo flag (QA 2026-12-04)
  if (!show) return null;
  return <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-warning-soft px-2 text-xs font-medium text-warning" title="Made on the WhatsApp demo page">Demo</span>;
}

export function SourceTag({ source }) {
  return (
    <span className={`inline-flex h-5 items-center rounded-full px-2 text-xs font-medium ${source === "whatsapp" ? "bg-success-soft text-success" : "bg-neutral-soft text-neutral"}`}>
      {source === "whatsapp" ? "WhatsApp" : "Desk"}
    </span>
  );
}

/*
  Buttons. Sizes: xs 28px, sm 32px, md 40px (default; 44px on phones), lg 48px. Radius 8px, weight 500, icon gap 8px.
  Variants: primary (brown), secondary (white + brown border), outline (neutral border), ghost,
  destructive (red), link. Older names still work: accent → primary, soft → outline, danger → destructive.
  `loading` keeps the button's size and shows a spinner in place of the label.
*/
const BTN_VARIANT = {
  primary: "bg-accent text-white shadow-btn hover:bg-accent-hover hover:shadow-btn-hover hover:-translate-y-px lift-on-hover active:translate-y-0 active:bg-accent-pressed active:shadow-xs",
  secondary: "bg-surface text-accent shadow-xs ring-1 ring-inset ring-accent hover:bg-accent-soft hover:shadow-sm",
  outline: "bg-surface text-ink shadow-xs ring-1 ring-inset ring-line hover:bg-panel hover:shadow-sm hover:ring-line-strong active:bg-panel-hover active:shadow-none",
  ghost: "text-ink hover:bg-panel active:bg-panel-hover",
  destructive: "bg-danger-solid text-white shadow-btn-danger hover:bg-danger-hover hover:-translate-y-px lift-on-hover active:translate-y-0 active:bg-[#991b1b] active:shadow-xs",
  link: "text-link underline-offset-4 hover:underline !h-auto !min-w-0 !px-0",
};
BTN_VARIANT.accent = BTN_VARIANT.primary;
BTN_VARIANT.soft = BTN_VARIANT.outline;
BTN_VARIANT.danger = BTN_VARIANT.destructive;

const BTN_SIZE = {
  xs: { cls: "h-7 px-3 text-[12px] gap-2 touch-hit", icon: 14 },
  sm: { cls: "h-8 px-3 text-sm gap-2 touch-hit", icon: 14 },
  md: { cls: "h-11 md:h-10 px-4 text-[14px] gap-2", icon: 16 },
  lg: { cls: "h-12 px-5 text-[16px] gap-2", icon: 20 },
};

export function Button({ variant = "primary", size = "md", loading = false, className = "", icon: Icon, children, disabled, ...props }) {
  const sz = BTN_SIZE[size] ?? BTN_SIZE.md;
  const hasText = children != null && children !== false;
  return (
    <button
      type="button"
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={`focus-ring relative inline-flex shrink-0 items-center justify-center rounded-full font-medium leading-5 transition-[color,background-color,box-shadow,transform] disabled:cursor-not-allowed disabled:opacity-45 disabled:translate-y-0 disabled:shadow-none ${hasText && variant !== "link" ? "min-w-20" : ""} ${sz.cls} ${BTN_VARIANT[variant] ?? BTN_VARIANT.primary} ${className}`}
      {...props}
    >
      <span className={`inline-flex items-center justify-center gap-[inherit] ${loading ? "invisible" : ""}`}>
        {Icon && <Icon size={sz.icon} strokeWidth={2} aria-hidden="true" />}
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
          <span className="spin h-4 w-4 rounded-full border-2 border-current border-r-transparent" />
        </span>
      )}
    </button>
  );
}

// Square icon-only button with a tooltip and an accessible name. sm 32px, md 40px (44px on phones).
export function IconButton({ icon: Icon, label, active, size = "md", className = "", ...props }) {
  const sz = size === "sm" ? "h-8 w-8 touch-hit" : "h-11 w-11 md:h-10 md:w-10";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`focus-ring relative grid shrink-0 place-items-center rounded-lg transition-colors ${sz} ${active ? "bg-accent text-white" : "text-ink hover:bg-panel"} ${className}`}
      {...props}
    >
      <Icon size={size === "sm" ? 16 : 18} strokeWidth={1.9} aria-hidden="true" />
    </button>
  );
}

/*
  Modal. Widths: sm 400, md 480 (default), lg 640, xl 800. Radius 16, padding 24, title 20px semibold.
  On phones it is a bottom sheet. Escape closes it, Tab stays inside it, and focus goes back afterwards.
*/
const MODAL_W = { sm: "sm:max-w-[400px]", md: "sm:max-w-[480px]", lg: "sm:max-w-[640px]", xl: "sm:max-w-[800px]" };
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([tabindex="-1"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Modal({ title, subtitle, onClose, children, footer, wide, size }) {
  const box = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  // What had focus when the modal opened (read during the first render, before any autoFocus inside).
  const opener = useRef(typeof document !== "undefined" ? document.activeElement : null);
  useEffect(() => {
    const before = opener.current;
    const el = box.current;
    // Focus the dialog unless a field inside already took focus (autoFocus).
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    const k = (e) => {
      if (e.key === "Escape") { if (!document.querySelector('[role="listbox"]')) close.current(); return; }
      if (e.key !== "Tab" || !el) return;
      const items = [...el.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); if (before?.isConnected) before.focus?.({ preventScroll: true }); };
  }, []);
  const w = MODAL_W[size ?? (wide ? "lg" : "md")];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`rise flex max-h-[92vh] w-full flex-col rounded-t-3xl border border-line bg-surface shadow-xl outline-none sm:rounded-3xl ${w}`}
      >
        <div className="flex items-start justify-between gap-4 px-4 pb-3 pt-5 sm:px-6">
          <div className="min-w-0">
            <h2 className="t-sub">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Close" size="sm" onClick={onClose} className="-mr-2 text-muted" />
        </div>
        <div className="scroll-thin overflow-y-auto px-4 pb-5 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-3 border-t border-line px-4 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}

// Form field: label above (13px / 500), 6px gap, the control, then helper text or an error.
export function Field({ label, hint, error, required, children }) {
  return (
    <label className="block">
      <span className="t-label mb-2 block">
        {label}
        {required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
      </span>
      {children}
      {error ? <span className="mt-2 block text-xs text-danger" role="alert">{error}</span>
        : hint && <span className="mt-2 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

// Text inputs: 40px high (44px on phones), 12px side padding, 1px border, 8px radius.
export const inputCls =
  "focus-ring h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink outline-none md:text-sm transition-colors placeholder:text-subtle hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:bg-panel disabled:text-muted md:h-10";
export const textareaCls =
  "focus-ring min-h-24 w-full rounded-lg border border-line bg-surface px-3 py-3 text-base text-ink outline-none md:text-sm transition-colors placeholder:text-subtle hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/20";

export function ErrorNote({ result }) {
  if (!result || result.ok) return null;
  return (
    <div role="alert" className="mt-3 flex gap-3 rounded-lg border border-[#fecaca] bg-danger-soft px-4 py-3 text-sm text-danger">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>
        <div>{result.message}</div>
        {result.code && <div className="mt-0.5 font-mono text-xs opacity-75">{result.code}</div>}
      </div>
    </div>
  );
}

export function Empty({ icon: Icon = Info, title, children }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-12 text-center">
      <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent"><Icon size={24} aria-hidden="true" /></span>
      <div className="t-comp">{title}</div>
      {children && <div className="mt-1 max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}

// Underlined tabs: 40px high, brown underline on the chosen one.
export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-white/70 p-1 [scrollbar-width:none]">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`focus-ring touch-hit inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors ${value === t.value ? "bg-ink text-white shadow-btn" : "text-muted hover:bg-white hover:text-ink hover:shadow-xs"}`}
        >
          {t.label}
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
        <div key={t.id} className="rise pointer-events-auto flex items-center gap-3 rounded-lg bg-ink px-4 py-3 text-sm text-white shadow-lg">
          {t.tone === "error" ? <AlertTriangle size={16} className="text-[#fca5a5]" aria-hidden="true" /> : <CheckCircle2 size={16} className="text-[#86efac]" aria-hidden="true" />}
          {t.text}
          <button className="focus-ring ml-2 rounded opacity-70 hover:opacity-100" aria-label="Dismiss" onClick={() => api.dismissToast(t.id)}>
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
    <div role="radiogroup" aria-label="Time format" className={`inline-flex h-9 items-center rounded-lg border border-line bg-surface p-0.5 text-xs ${className}`}>
      {[["12h", "12 h"], ["24h", "24 h"]].map(([v, label]) => (
        <button
          key={v}
          role="radio"
          aria-checked={timeFmt === v}
          onClick={() => api.setTimeFmt(v)}
          title={v === "12h" ? "Show times like 1:15 PM" : "Show times like 13:15"}
          className={`focus-ring touch-hit h-full min-w-11 whitespace-nowrap rounded-md px-2 font-medium transition-colors sm:px-3 ${timeFmt === v ? "bg-ink text-white shadow-btn" : "text-muted hover:text-ink"}`}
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
