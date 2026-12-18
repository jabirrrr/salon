// Form building blocks. Plain semantic HTML: every control has a <label>, errors are tied to their control with
// aria-describedby + aria-invalid, and every field has a stable id derived from its error path (fid), so
// "Continue" can open the right section and put the cursor on the first thing that needs fixing.
import { AlertCircle, ChevronDown } from "lucide-react";

/** The DOM id for a field, from its error path ("branch.b1.name" → "f-branch-b1-name"). */
export const fid = (path) => `f-${String(path).replace(/[^A-Za-z0-9_-]/g, "-")}`;

/** Put the cursor on a field after the section holding it has opened (two frames: render, then layout). */
export function focusField(path) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = document.getElementById(fid(path));
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "center" });
  }));
}

const msgId = (id) => `${id}-msg`;
const describedBy = (id, error, help) => (error || help ? msgId(id) : undefined);

function Message({ id, error, help }) {
  if (error) {
    return (
      <p id={msgId(id)} className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-5 text-error">
        <AlertCircle size={14} className="mt-[3px] shrink-0" aria-hidden="true" />{error}
      </p>
    );
  }
  return help ? <p id={msgId(id)} className="t-help mt-1.5">{help}</p> : null;
}

/** A label, the control (children), and its help or error line. */
export function Field({ id, label, help, error, children, className = "" }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="t-label">{label}</label>
      {children}
      <Message id={id} error={error} help={help} />
    </div>
  );
}

export function Input({ id, value, onChange, error, help, className = "", ...rest }) {
  return (
    <input id={id} className={`field ${className}`} value={value ?? ""} onChange={(e) => onChange(e.target.value)}
      aria-invalid={error ? "true" : undefined} aria-describedby={describedBy(id, error, help)} {...rest} />
  );
}

export function TextArea({ id, value, onChange, error, help, className = "", ...rest }) {
  return (
    <textarea id={id} className={`field ${className}`} value={value ?? ""} onChange={(e) => onChange(e.target.value)}
      aria-invalid={error ? "true" : undefined} aria-describedby={describedBy(id, error, help)} {...rest} />
  );
}

export function Select({ id, value, onChange, options, error, help, placeholder, className = "", ...rest }) {
  return (
    <select id={id} className={`field ${className}`} value={value ?? ""} onChange={(e) => onChange(e.target.value)}
      aria-invalid={error ? "true" : undefined} aria-describedby={describedBy(id, error, help)} {...rest}>
      {placeholder && <option value="" disabled>{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
    </select>
  );
}

/** An on/off switch with its label beside it (role=switch, so screen readers say "on" / "off"). */
export function Switch({ id, checked, onChange, label, help, disabled = false }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <span id={`${id}-label`} className="block text-[15px] font-medium leading-6">{label}</span>
        {help && <p id={msgId(id)} className="t-help">{help}</p>}
      </div>
      <button id={id} type="button" role="switch" aria-checked={checked ? "true" : "false"} aria-labelledby={`${id}-label`}
        aria-describedby={help ? msgId(id) : undefined} disabled={disabled} onClick={() => onChange(!checked)}
        className="focus-ring -m-1 mt-0.5 shrink-0 rounded-full p-1 disabled:opacity-50">
        <span className="switch" />
      </button>
    </div>
  );
}

/** Pick several (aria-pressed buttons in a fieldset). The fieldset takes focus when it holds the first error. */
export function Chips({ id, label, options, value, onChange, error, help }) {
  return (
    <fieldset id={id} tabIndex={-1} aria-describedby={describedBy(id, error, help)} className="min-w-0 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bronze-line">
      <legend className="t-label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button key={o.value} type="button" aria-pressed={on ? "true" : "false"} className="chip focus-ring"
              onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}>
              {o.label}
            </button>
          );
        })}
      </div>
      <Message id={id} error={error} help={help} />
    </fieldset>
  );
}

/** One collapsible part of a step. Only one is open at a time, so a step never shows a wall of fields. */
export function Section({ id, title, summary, open, onToggle, attention, children }) {
  return (
    <div className="border-t hairline first:border-t-0">
      <h2 className="m-0">
        <button type="button" id={`${id}-h`} aria-expanded={open ? "true" : "false"} aria-controls={`${id}-p`} onClick={onToggle}
          className="focus-ring flex w-full items-center gap-3 rounded-xl py-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="t-section block">{title}</span>
            {summary && <span className="t-help block truncate">{summary}</span>}
          </span>
          {attention && <span className="shrink-0 rounded-full bg-error-soft px-2.5 py-0.5 text-[12px] font-medium text-error">Needs a look</span>}
          <ChevronDown size={18} className={`shrink-0 text-brown transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      </h2>
      {open && <div id={`${id}-p`} role="region" aria-labelledby={`${id}-h`} className="space-y-5 pb-6">{children}</div>}
    </div>
  );
}

/** After a failed Continue: what needs fixing, each line a shortcut to its field. */
export function ErrorSummary({ errors, onPick }) {
  const entries = Object.entries(errors ?? {}).filter(([, v]) => typeof v === "string");
  if (!entries.length) return null;
  return (
    <div role="alert" className="mb-5 rounded-2xl bg-error-soft px-4 py-3 text-[14px] leading-6 text-error">
      <p className="font-medium">{entries.length === 1 ? "One thing needs a look" : `${entries.length} things need a look`}</p>
      <ul className="mt-1 space-y-0.5">
        {entries.slice(0, 4).map(([k, v]) => (
          <li key={k}>
            <button type="button" className="focus-ring rounded text-left underline underline-offset-2 hover:no-underline" onClick={() => onPick(k)}>{v}</button>
          </li>
        ))}
      </ul>
      {entries.length > 4 && <p className="mt-1">And {entries.length - 4} more, marked below.</p>}
    </div>
  );
}

/** Initials on a sand disc (the app never shows photos of people). */
export function Initials({ name }) {
  const words = String(name || "?").replace(/[^A-Za-z0-9 ]/g, " ").split(" ").filter(Boolean);
  const text = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
  return <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand text-[13px] font-semibold text-bronze">{text}</span>;
}
