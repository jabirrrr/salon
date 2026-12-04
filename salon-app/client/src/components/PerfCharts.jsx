import { useEffect, useRef, useState } from "react";
import { fmtDate, rupees } from "../lib/time.js";

// Charts for the Staff → Performance tab (2026-12-04). Plain SVG/HTML, no chart library, following the dataviz rules:
// one hue for magnitude, thin marks with 4px rounded ends, recessive grid, a tooltip on every mark, text in text inks.
// Outcome colours: checked with the dataviz validator on the white card (all six checks pass, in this order).
export const ACCENT = "#4f5bd5", ACCENT_TRACK = "#e7e9fb";
const INK = "#16162e", MUTED = "#5d6080", GRID = "#eceef6";
export const OUTCOMES = [
  { key: "completed", label: "Completed", color: "#16a34a" },
  { key: "still_booked", label: "Still booked", color: "#2563eb" },
  { key: "no_show", label: "No-show", color: "#d97706" },
  { key: "moved", label: "Moved", color: "#7c3aed" },
  { key: "cancelled", label: "Cancelled", color: "#e11d48" },
];
export const outcomeValue = (s, key) => (key === "cancelled" ? s.cancelled_late + s.cancelled_customer + s.cancelled_salon : s[key]);
export const compactRupees = (n) => (n >= 100000 ? `₹${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : rupees(n));

function useWidth(min = 260) {
  const ref = useRef(null);
  const [w, setW] = useState(560);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(min, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [min]);
  return [ref, w];
}

// Width of a chart label in the page font (canvas measure; a generous estimate where there is no canvas).
let measureCtx;
function textWidth(s, size = 11, weight = 400) {
  try {
    measureCtx ??= document.createElement("canvas").getContext("2d");
    measureCtx.font = `${weight} ${size}px Outfit, ui-sans-serif, system-ui, sans-serif`;
    return measureCtx.measureText(s).width;
  } catch {
    return s.length * size * 0.62;
  }
}

/** Where a label centred on cx goes so it stays inside 0..W: the middle, or inset with start / end at the edge. */
function placeLabel(cx, w, W, edge = 2) {
  if (cx + w / 2 > W - edge) return { anchor: "end", at: W - edge, from: W - edge - w, to: W - edge };
  if (cx - w / 2 < edge) return { anchor: "start", at: edge, from: edge, to: edge + w };
  return { anchor: "middle", at: cx, from: cx - w / 2, to: cx + w / 2 };
}

function Tip({ x, y, children, width }) {
  const left = Math.min(Math.max(x, 70), width - 70);
  return (
    <div role="status" className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-surface px-3 py-2 text-xs shadow-[0_8px_24px_-6px_rgb(22_22_46/.25)] ring-1 ring-line"
      style={{ left, top: y - 8 }}>{children}</div>
  );
}

/** Sparkline: a quiet line of a daily series; the last point marked. */
export function Sparkline({ values, width = 96, height = 28 }) {
  if (!values?.length) return null;
  const max = Math.max(1, ...values);
  const x = (i) => (values.length === 1 ? width / 2 : (i / (values.length - 1)) * (width - 4) + 2);
  const y = (v) => height - 3 - (v / max) * (height - 6);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  return (
    <svg width={width} height={height} aria-hidden="true" className="overflow-visible">
      <path d={`${d}L${x(values.length - 1)},${height}L${x(0)},${height}Z`} fill={ACCENT} opacity="0.1" />
      <path d={d} fill="none" stroke={ACCENT} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(values.length - 1)} cy={y(values.at(-1))} r="3.5" fill={ACCENT} stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

/** Meter: one share against its whole, same-hue track. */
export function Meter({ pct, label }) {
  const v = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: ACCENT_TRACK }} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? 0} aria-label={label}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${v}%`, background: ACCENT }} />
    </div>
  );
}

/** Area + line of one daily series, with a crosshair tooltip that snaps to the day. */
export function TrendChart({ days, valueKey = "completed", format = (v) => String(v), label }) {
  const [box, W] = useWidth();
  const [hover, setHover] = useState(null);
  const H = 220;
  const vals = days.map((d) => d[valueKey]);
  const max = Math.max(1, ...vals);
  const step = niceStep(max * 1.2);
  const top = Math.ceil((max * 1.2) / step) * step;   // headroom above the highest point for its label
  const ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
  // the left margin fits the widest value label (₹1.2L needs more room than 12)
  const P = { l: Math.max(36, Math.ceil(Math.max(...ticks.map((t) => textWidth(format(t))))) + 14), r: 12, t: 16, b: 28 };
  const pw = W - P.l - P.r, ph = H - P.t - P.b;
  const x = (i) => P.l + (days.length === 1 ? pw / 2 : (i / (days.length - 1)) * pw);
  const y = (v) => P.t + ph - (v / top) * ph;
  const line = vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  // Day labels (UI audit 2026-12-05): spaced by their measured width so they never overlap, the last day always
  // shown, and a label at either end inset (start / end anchored) instead of running past the chart and being cut.
  const dayText = days.map((d) => fmtDate(d.date).slice(4));
  const GAP = 12;
  const every = Math.max(1, Math.ceil((Math.max(0, ...dayText.map((s) => textWidth(s))) + GAP) / (days.length > 1 ? pw / (days.length - 1) : pw)));
  const dayLabel = (i) => ({ i, ...placeLabel(x(i), textWidth(dayText[i]), W) });
  const xLabels = [];
  if (days.length) {
    const last = dayLabel(days.length - 1);
    for (let i = 0; i < days.length - 1; i += every) {
      const p = dayLabel(i), prev = xLabels.at(-1);
      if ((prev && p.from < prev.to + GAP) || p.to + GAP > last.from) continue;
      xLabels.push(p);
    }
    xLabels.push(last);
  }
  const peak = vals.indexOf(Math.max(...vals));
  const peakLabel = placeLabel(x(peak), textWidth(format(vals[peak] ?? 0), 11, 600), W);
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - P.l) / pw) * (days.length - 1));
    setHover(Math.max(0, Math.min(days.length - 1, i)));
  };
  return (
    <div ref={box} className="relative" onMouseLeave={() => setHover(null)}>
      {/* pan-y: a finger on the chart still scrolls the page on phones (the readout is for mouse hover) */}
      <svg width={W} height={H} role="img" aria-label={label} onMouseMove={onMove} className="block touch-pan-y">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text x={P.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={MUTED} style={{ fontVariantNumeric: "tabular-nums" }}>{format(t)}</text>
          </g>
        ))}
        {xLabels.map((p) => (
          <text key={days[p.i].date} x={p.at} y={H - 8} textAnchor={p.anchor} fontSize="11" fill={MUTED}>{dayText[p.i]}</text>
        ))}
        <path d={`${line}L${x(days.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={ACCENT} opacity="0.1" />
        <path d={line} fill="none" stroke={ACCENT} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {vals[peak] > 0 && hover == null && (
          <g>
            <circle cx={x(peak)} cy={y(vals[peak])} r="4" fill={ACCENT} stroke="#fff" strokeWidth="2" />
            <text x={peakLabel.at} y={y(vals[peak]) - 10} textAnchor={peakLabel.anchor} fontSize="11" fontWeight="600" fill={INK}>{format(vals[peak])}</text>
          </g>
        )}
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={P.t + ph} stroke={MUTED} strokeOpacity="0.5" />
            <circle cx={x(hover)} cy={y(vals[hover])} r="4.5" fill={ACCENT} stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hover != null && (
        <Tip x={x(hover)} y={y(vals[hover])} width={W}>
          <div className="text-sm font-semibold text-ink">{format(vals[hover])}</div>
          <div className="text-muted">{fmtDate(days[hover].date)}</div>
        </Tip>
      )}
    </div>
  );
}

const niceStep = (max) => {
  const raw = max / 4, pow = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
};

/** Ranked horizontal bars, one hue, largest first, value at the tip; tap/click a row. */
export function RankedBars({ rows, format = (v) => String(v), onPick, empty = "Nothing to show yet.", max: fixedMax }) {
  const [hover, setHover] = useState(null);
  const max = fixedMax ?? Math.max(1, ...rows.map((r) => r.value ?? 0));
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    // a row you can tap is 44px tall on phones (UI audit 2026-12-05); from md the rows keep their compact size
    <ul className={onPick ? "space-y-1 md:space-y-2.5" : "space-y-2.5"}>
      {rows.map((r) => {
        const pct = r.value == null ? 0 : Math.max(r.value > 0 ? 2 : 0, (r.value / max) * 100);
        const Row = onPick ? "button" : "div";
        return (
          <li key={r.id}>
            <Row onClick={onPick ? () => onPick(r.id) : undefined} onMouseEnter={() => setHover(r.id)} onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(r.id)} onBlur={() => setHover(null)}
              className={`grid w-full grid-cols-[minmax(5.5rem,8rem)_minmax(0,1fr)] items-center gap-3 rounded-lg text-left ${onPick ? "focus-ring min-h-11 hover:bg-panel md:min-h-0" : ""} px-1 py-0.5`}
              aria-label={`${r.label}: ${r.value == null ? "no data" : format(r.value)}`}>
              <span className="flex min-w-0 items-center gap-2 text-sm">
                {r.dot && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.dot }} aria-hidden="true" />}
                <span className="truncate">{r.label}</span>
              </span>
              <span className="flex min-w-0 items-center gap-2">
                <span className="relative h-4 min-w-0 flex-1">
                  <span className="absolute inset-y-0 left-0 rounded-r-[4px] transition-[width] duration-500"
                    style={{ width: `${pct}%`, background: ACCENT, opacity: hover && hover !== r.id ? 0.55 : 1 }} />
                </span>
                <span className="w-16 shrink-0 text-right text-sm font-medium tabular-nums text-ink">{r.value == null ? "—" : format(r.value)}</span>
              </span>
            </Row>
          </li>
        );
      })}
    </ul>
  );
}

/** One whole split into outcome parts (thin segmented bar), with a hover readout. */
export function OutcomeBar({ s, height = 8 }) {
  const [hover, setHover] = useState(null);
  const parts = OUTCOMES.map((o) => ({ ...o, n: outcomeValue(s, o.key) })).filter((p) => p.n > 0);
  const total = parts.reduce((n, p) => n + p.n, 0);
  if (!total) return <div className="rounded-full bg-panel" style={{ height }} aria-label="No bookings" />;
  return (
    <div className="relative">
      <div className="flex gap-[2px]" style={{ height }} role="img"
        aria-label={parts.map((p) => `${p.label} ${p.n}`).join(", ")}>
        {parts.map((p) => (
          <div key={p.key} onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)}
            className="h-full first:rounded-l-full last:rounded-r-full transition-opacity"
            style={{ width: `${(p.n / total) * 100}%`, background: p.color, opacity: hover && hover.key !== p.key ? 0.5 : 1 }} />
        ))}
      </div>
      {hover && (
        <div className="pointer-events-none absolute right-0 top-full z-10 mt-1 rounded-lg bg-surface px-2.5 py-1.5 text-xs shadow ring-1 ring-line">
          <span className="font-semibold text-ink">{hover.n}</span> <span className="text-muted">{hover.label.toLowerCase()} · {Math.round((hover.n / total) * 100)}%</span>
        </div>
      )}
    </div>
  );
}

export function OutcomeLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {OUTCOMES.map((o) => (
        <li key={o.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: o.color }} aria-hidden="true" />{o.label}</li>
      ))}
    </ul>
  );
}

/** How many of each star: 5★ down to 1★, ranked bars in one hue. */
export function StarBars({ counts }) {
  const total = counts.reduce((n, x) => n + x, 0);
  const max = Math.max(1, ...counts);
  return (
    <ul className="space-y-1.5">
      {[5, 4, 3, 2, 1].map((k) => {
        const n = counts[k - 1];
        return (
          <li key={k} className="grid grid-cols-[2rem_minmax(0,1fr)_2.5rem] items-center gap-2 text-xs" aria-label={`${k} stars: ${n}`}>
            <span className="text-muted">{k} ★</span>
            <span className="h-2 overflow-hidden rounded-full" style={{ background: ACCENT_TRACK }}>
              <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${(n / max) * 100}%`, background: ACCENT }} />
            </span>
            <span className="text-right tabular-nums text-ink">{total ? `${Math.round((n / total) * 100)}%` : "—"}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Five stars, filled to the average (to the tenth). */
export function Stars({ value, size = 16 }) {
  const v = value ?? 0;
  return (
    <span className="inline-flex" aria-label={value == null ? "No rating yet" : `${value.toFixed(1)} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, v - i));
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <defs><linearGradient id={`st${i}-${Math.round(fill * 100)}`}><stop offset={`${fill * 100}%`} stopColor="#f5a524" /><stop offset={`${fill * 100}%`} stopColor="#e5e7f0" /></linearGradient></defs>
            <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" fill={`url(#st${i}-${Math.round(fill * 100)})`} />
          </svg>
        );
      })}
    </span>
  );
}

export { compactRupees as money };
