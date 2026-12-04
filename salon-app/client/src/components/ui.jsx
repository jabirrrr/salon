import { useEffect, useId, useRef } from "react";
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
  Buttons. Sizes on desktop: xs 40px (12px text), sm 40px (compact padding, 13px text), md 40px (default), lg 48px;
  44px for sm / md / lg on phones. Radius 10px, weight 500, icon gap 8px.
  Variants: primary (filled indigo), secondary (white + indigo outline), outline (neutral border), ghost (low emphasis),
  destructive (red), danger-outline (red text + outline), link. Older names still work: accent → primary, soft → outline, danger → destructive.
  `loading` keeps the button's size and shows a spinner in place of the label.
*/
const BTN_VARIANT = {
  primary: "bg-accent text-white shadow-[0_1px_2px_rgb(29_34_51/.12)] hover:bg-accent-hover active:bg-accent-pressed",
  secondary: "bg-surface text-accent-ink ring-1 ring-inset ring-accent/45 hover:bg-accent-soft hover:ring-accent/60 active:bg-accent-soft",
  outline: "bg-surface text-ink ring-1 ring-inset ring-line hover:bg-panel hover:ring-line-strong active:bg-panel-hover",
  ghost: "text-ink hover:bg-panel active:bg-panel-hover",
  destructive: "bg-danger-solid text-white hover:bg-danger-hover active:bg-[#991b1b]",
  // quieter but still clearly destructive: red text and outline (e.g. "Switch off this person" inside a form)
  "danger-outline": "bg-surface text-danger ring-1 ring-inset ring-danger/35 hover:bg-danger-soft hover:ring-danger/50 active:bg-danger-soft",
  link: "text-link underline-offset-4 hover:underline !h-auto !min-w-0 !px-0",
};
BTN_VARIANT.accent = BTN_VARIANT.primary;
BTN_VARIANT.soft = BTN_VARIANT.outline;
BTN_VARIANT.danger = BTN_VARIANT.destructive;

const BTN_SIZE = {
  xs: { cls: "h-10 px-3 text-[12px] gap-1.5 touch-hit", icon: 14 },
  sm: { cls: "h-11 md:h-10 px-3.5 text-[13px] gap-2", icon: 15 },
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
      className={`focus-ring relative inline-flex shrink-0 items-center justify-center rounded-lg font-medium leading-5 transition-colors disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${hasText && variant !== "link" ? "min-w-20" : ""} ${sz.cls} ${BTN_VARIANT[variant] ?? BTN_VARIANT.primary} ${className}`}
      {...props}
    >
      <span className={`inline-flex items-center justify-center gap-[inherit] ${loading ? "invisible" : ""}`}>
        {Icon && <Icon size={sz.icon} strokeWidth={1.9} aria-hidden="true" />}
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

// Square icon-only button with a tooltip and an accessible name. 40px on desktop, 44px on phones.
export function IconButton({ icon: Icon, label, active, size = "md", className = "", ...props }) {
  const sz = "h-11 w-11 md:h-10 md:w-10";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`focus-ring relative grid shrink-0 place-items-center rounded-lg transition-colors ${sz} ${active ? "bg-accent-soft text-accent-ink" : "text-ink hover:bg-panel"} ${className}`}
      {...props}
    >
      <Icon size={size === "sm" ? 16 : 18} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

/*
  Modal. Widths: sm 400, md 480 (default), lg 640, xl 800. Radius 16, padding 24, title 18px semibold.
  Desktop: a centred dialog. Phones: short tasks (sm / md) open as a bottom sheet; long forms (lg / xl / wide, or
  `full`) take the whole screen. The footer (Save / Apply) stays pinned below the scrolling body and clears the
  safe-area inset. Escape closes it, Tab stays inside it, and focus goes back afterwards.
*/
const MODAL_W = { sm: "sm:max-w-[400px]", md: "sm:max-w-[480px]", lg: "sm:max-w-[640px]", xl: "sm:max-w-[800px]" };
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([tabindex="-1"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Modal({ title, subtitle, onClose, children, footer, wide, size, full }) {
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
  const key = size ?? (wide ? "lg" : "md");
  const w = MODAL_W[key];
  const tall = full || key === "lg" || key === "xl";   // long forms: full height on phones
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`rise flex w-full flex-col border-line bg-surface shadow-[0_24px_48px_-12px_rgb(29_34_51/.28)] outline-none sm:h-auto sm:max-h-[min(92dvh,56rem)] sm:rounded-3xl sm:border ${tall ? "h-[100dvh]" : "max-h-[92dvh] rounded-t-3xl border-t"} ${w}`}
      >
        {!tall && <span aria-hidden="true" className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line-strong sm:hidden" />}
        <div className={`flex shrink-0 items-start justify-between gap-4 px-4 pb-3 sm:px-6 sm:pt-5 ${tall ? "border-b border-line pt-[max(1rem,env(safe-area-inset-top))] sm:border-b-0" : "pt-3"}`}>
          <div className="min-w-0">
            <h2 className="t-sub">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Close" size="sm" onClick={onClose} className="-mr-1 text-muted hover:text-ink" />
        </div>
        <div className={`scroll-thin min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 ${tall ? "pt-4 sm:pt-0" : ""} ${footer ? "pb-5" : "pb-[max(1.25rem,env(safe-area-inset-bottom))]"}`}>{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-line bg-surface px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] max-sm:[&>button]:flex-1 sm:rounded-b-3xl sm:px-6 sm:py-4">
            {footer}
          </div>
        )}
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
  "focus-ring h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink md:text-sm outline-none transition-colors placeholder:text-subtle hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:bg-panel disabled:text-muted md:h-10";
export const textareaCls =
  "focus-ring min-h-24 w-full rounded-lg border border-line bg-surface px-3 py-3 text-base text-ink md:text-sm outline-none transition-colors placeholder:text-subtle hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/20";

export function ErrorNote({ result }) {
  if (!result || result.ok) return null;
  return (
    <div role="alert" className="mt-3 flex gap-3 rounded-xl border border-[#fbcaca] bg-danger-soft px-4 py-3 text-sm text-danger">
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
      <span className="icon-chip mb-3 h-12 w-12"><Icon size={22} strokeWidth={1.75} aria-hidden="true" /></span>
      <div className="t-comp">{title}</div>
      {children && <div className="mt-1 max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}

// Pill tabs: a white track with a hairline border; the chosen tab is a pale indigo pill with indigo text.
// Each tab is 44px high on phones and 40px on desktop. By default the row scrolls sideways inside itself; `wrap`
// lets the tabs flow onto a second line instead (no hidden tabs on a phone).
// Keyboard: Tab reaches the chosen tab only; Left / Right / Home / End move and choose (roving tabindex).
// `panelId`: the id of the element showing the chosen tab's content (it gets role="tabpanel" from the page).
// `id`: base for the tab ids (`${id}-${value}`), so a panel can point back with aria-labelledby.
export const tabCls = (on) =>
  `focus-ring inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors md:min-h-10 ${on ? "bg-accent-soft text-accent-ink" : "text-muted hover:bg-panel hover:text-ink"}`;
export const tabTrack = "no-scrollbar inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full border border-line bg-surface p-0.5";
export const tabTrackWrap = "inline-flex max-w-full flex-wrap gap-0.5 rounded-[24px] border border-line bg-surface p-0.5";
export function Tabs({ tabs, value, onChange, wrap = false, id, panelId, label }) {
  const auto = useId().replace(/:/g, "");
  const base = id ?? `tabs-${auto}`;
  const onKey = (e) => {
    const i = tabs.findIndex((t) => t.value === value);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    onChange(next.value);
    e.currentTarget.querySelector(`[data-tab="${CSS.escape(String(next.value))}"]`)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className={wrap ? tabTrackWrap : tabTrack} onKeyDown={onKey}>
      {tabs.map((t) => {
        const on = value === t.value;
        return (
          <button
            key={t.value}
            id={`${base}-${t.value}`}
            data-tab={t.value}
            role="tab"
            aria-selected={on}
            aria-controls={panelId}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.value)}
            className={tabCls(on)}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

// Choice chip for forms (several can be on): 44px on phones, 40px on desktop; chosen = pale indigo, indigo text, a tick.
export const chipCls = (on) =>
  `focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium ring-1 ring-inset transition-colors disabled:cursor-not-allowed disabled:opacity-60 md:min-h-10 ${on ? "bg-accent-soft text-accent-ink ring-accent/40" : "bg-surface text-ink ring-line hover:bg-panel"}`;

export function Toaster() {
  const { toasts, api } = useStore();
  useEffect(() => {
    if (!toasts.length) return;
    const t = setTimeout(() => api.dismissToast(toasts[0].id), 3200);
    return () => clearTimeout(t);
  }, [toasts, api]);
  return (
    <div className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 right-4 z-[60] flex flex-col items-end gap-2 md:bottom-6 md:left-auto" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="rise pointer-events-auto flex max-w-full items-center gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-lg">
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
    <div role="radiogroup" aria-label="Time format" className={`inline-flex h-[46px] items-center rounded-full border border-line bg-surface p-0.5 text-xs ${className}`}>
      {[["12h", "12 h"], ["24h", "24 h"]].map(([v, label]) => (
        <button
          key={v}
          role="radio"
          aria-checked={timeFmt === v}
          onClick={() => api.setTimeFmt(v)}
          title={v === "12h" ? "Show times like 1:15 PM" : "Show times like 13:15"}
          className={`focus-ring h-full min-w-11 whitespace-nowrap rounded-full px-2 font-medium transition-colors md:min-w-10 sm:px-2.5 ${timeFmt === v ? "bg-accent-soft text-accent-ink" : "text-muted hover:text-ink"}`}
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
