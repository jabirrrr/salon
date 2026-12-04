import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

// One dropdown for the whole app (replaces the browser's own <select>, whose open list can't be styled).
//   <Select value="x" onChange={(value) => ...} options={[{ value, label, disabled? } | "text"]} placeholder="Choose…" />
// Keyboard: Enter / Space / Arrow keys open it; arrows, Home, End move; Enter picks; Escape or Tab closes; typing jumps.
// The list is drawn on <body> so a modal's scroll area never clips it, and it flips above when there is no room below.
// variant "field" = form box (default), "pill" = small rounded filter in a header.
const FIELD = "focus-ring flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 text-left text-sm text-ink transition-colors hover:border-line-strong data-[open=true]:border-accent data-[open=true]:ring-2 data-[open=true]:ring-accent/20 md:h-10";
const PILL = "focus-ring inline-flex h-11 md:h-10 items-center gap-2 rounded-full border border-line bg-surface pl-3.5 pr-3 text-[13px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-panel data-[open=true]:border-accent data-[open=true]:ring-2 data-[open=true]:ring-accent/20";
const MAX_LIST = 264;
const SEARCH_FROM = 9;   // more choices than this: a search box at the top of the list

const norm = (o) => (typeof o === "object" ? o : { value: o, label: String(o) });

export default function Select({ value, onChange, options, placeholder = "Choose…", disabled = false, variant = "field", className = "", "aria-label": ariaLabel, icon: Icon }) {
  const opts = options.map(norm);
  const id = useId();
  const btn = useRef(null);
  const list = useRef(null);
  const typed = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const [find, setFind] = useState("");
  const searchable = opts.length >= SEARCH_FROM;
  const search = useRef(null);
  const matches = (o) => !find || o.label.toLowerCase().includes(find.trim().toLowerCase());

  const selected = opts.findIndex((o) => o.value === value);
  const shown = selected >= 0 ? opts[selected].label : null;
  const firstEnabled = () => opts.findIndex((o) => !o.disabled);
  const step = (from, dir) => {
    for (let i = from + dir; i >= 0 && i < opts.length; i += dir) if (!opts[i].disabled && matches(opts[i])) return i;
    return from;
  };

  const close = useCallback(() => setOpen(false), []);
  const openList = () => {
    if (disabled) return;
    setActive(selected >= 0 && !opts[selected].disabled ? selected : firstEnabled());
    setFind("");
    setOpen(true);
  };
  const pick = (i) => {
    const o = opts[i];
    if (!o || o.disabled) return;
    onChange(o.value);
    setOpen(false);
    btn.current?.focus();
  };

  // Place the list under the box (or above it when there is no room), at the box's width.
  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const need = Math.min(MAX_LIST, opts.length * 44 + 10);
    const below = window.innerHeight - r.bottom - 12;
    const up = below < need && r.top > below;
    const room = Math.max(120, (up ? r.top : below) - 4);
    setPos({ left: r.left, width: Math.max(r.width, 170), maxHeight: Math.min(MAX_LIST, room), top: up ? undefined : r.bottom + 6, bottom: up ? window.innerHeight - r.top + 6 : undefined });
  }, [open, opts.length]);

  // Close on outside click, resize, or scrolling anything except the list itself.
  useEffect(() => {
    if (!open) return;
    const down = (e) => { if (!list.current?.contains(e.target) && !btn.current?.contains(e.target)) close(); };
    const scroll = (e) => { if (!list.current?.contains(e.target)) close(); };
    document.addEventListener("mousedown", down);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", scroll, true);
    return () => { document.removeEventListener("mousedown", down); window.removeEventListener("resize", close); window.removeEventListener("scroll", scroll, true); };
  }, [open, close]);

  // With a search box, typing goes there.
  useEffect(() => { if (open && searchable && pos) search.current?.focus(); }, [open, searchable, pos]);
  const onFind = (text) => {
    setFind(text);
    const t = text.trim().toLowerCase();
    const hit = opts.findIndex((o) => !o.disabled && (!t || o.label.toLowerCase().includes(t)));
    setActive(hit);
  };

  // Keep the highlighted row in view.
  useEffect(() => {
    if (open && active >= 0) list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, pos]);

  const onKey = (e) => {
    if (disabled) return;
    const k = e.key;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(k)) { e.preventDefault(); openList(); }
      return;
    }
    if (k === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    else if (k === "Tab") close();
    else if (k === "ArrowDown") { e.preventDefault(); setActive((a) => step(a, 1)); }
    else if (k === "ArrowUp") { e.preventDefault(); setActive((a) => step(a, -1)); }
    else if (k === "Home") { e.preventDefault(); setActive(firstEnabled()); }
    else if (k === "End") { e.preventDefault(); setActive(opts.length - 1 - [...opts].reverse().findIndex((o) => !o.disabled)); }
    else if (k === "Enter" || k === " ") { e.preventDefault(); pick(active); }
    else if (k.length === 1 && !searchable) {   // type to jump: "ba" finds "Balayage"
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + k.toLowerCase(), at: now };
      const hit = opts.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) setActive(hit);
    }
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
        aria-label={ariaLabel}
        data-open={open}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKey}
        className={`${variant === "pill" ? PILL : FIELD} ${disabled ? "cursor-not-allowed opacity-50" : ""} ${className}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {Icon && <Icon size={15} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />}
          <span className={`truncate ${shown == null ? "text-muted" : ""}`}>{shown ?? placeholder}</span>
        </span>
        <ChevronDown size={16} strokeWidth={1.75} className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && pos && createPortal(
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          onMouseDown={(e) => e.preventDefault()}   // keep focus on the box
          style={{ position: "fixed", left: pos.left, top: pos.top, bottom: pos.bottom, minWidth: pos.width, maxHeight: pos.maxHeight }}
          className="rise scroll-thin z-[70] w-max max-w-[min(92vw,22rem)] overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-[0_12px_32px_-8px_rgb(29_34_51/.2)]"
        >
          {searchable && (
            <li className="sticky top-0 z-10 -m-1 mb-1 bg-surface p-1">
              <input ref={search} value={find} onChange={(e) => onFind(e.target.value)} onKeyDown={onKey} placeholder="Search…" aria-label="Search the list"
                className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-base outline-none md:text-sm md:h-9 placeholder:text-subtle focus:border-accent focus:ring-2 focus:ring-accent/20" />
            </li>
          )}
          {opts.map((o, i) => matches(o) && (
            <li
              key={String(o.value)}
              id={`${id}-${i}`}
              data-i={i}
              role="option"
              aria-selected={i === selected}
              aria-disabled={o.disabled || undefined}
              onMouseEnter={() => !o.disabled && setActive(i)}
              onClick={() => pick(i)}
              className={`flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-sm md:min-h-9 ${o.disabled ? "cursor-not-allowed text-subtle" : "cursor-pointer"} ${i === active && !o.disabled ? (i === selected ? "bg-accent-soft" : "bg-panel") : ""} ${i === selected ? "font-medium text-accent-ink" : ""}`}
            >
              <span className="truncate">{o.label}</span>
              {i === selected && <Check size={14} className="shrink-0" aria-hidden="true" />}
            </li>
          ))}
          {!opts.length && <li className="px-3 py-2 text-sm text-muted">Nothing to choose</li>}
          {!!opts.length && !opts.some(matches) && <li className="px-3 py-2 text-sm text-muted">No match</li>}
        </ul>,
        document.body,
      )}
    </>
  );
}
