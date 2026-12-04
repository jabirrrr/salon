import { useId, useLayoutEffect, useRef, useState } from "react";
import { fmtDate, rupees } from "../lib/time.js";
import { Avatar } from "./ui.jsx";

// Charts for the Staff → Performance tab (2026-12-04, restyled the same day). Plain SVG/HTML, no chart library,
// following the dataviz rules: one hue (indigo) for magnitude, smooth marks with rounded ends, a hairline grid that
// stays in the background, a readout on every mark (hover, tap or arrow keys), text in the text inks.
// Outcome colours: checked with the dataviz validator on the white card (all six checks pass, in this order).
export const ACCENT = "#4f5ce5", ACCENT_TRACK = "#eef0ff";
const INK = "#1d2233", MUTED = "#60697b", GRID = "#eef0f5";
const STAR = "#f5a524", STAR_TRACK = "#fdf1dc";
export const OUTCOMES = [
  { key: "completed", label: "Completed", color: "#16a34a" },
  { key: "still_booked", label: "Still booked", color: "#2563eb" },
  { key: "no_show", label: "No-show", color: "#d97706" },
  { key: "moved", label: "Moved", color: "#7c3aed" },
  { key: "cancelled", label: "Cancelled", color: "#e11d48" },
];
export const outcomeValue = (s, key) => (key === "cancelled" ? s.cancelled_late + s.cancelled_customer + s.cancelled_salon : s[key]);
export const compactRupees = (n) => (n >= 100000 ? `₹${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : rupees(n));

// The chart's own width, read before the first paint (no fixed starting width that could push a dialog wider).
function useWidth(min = 240) {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setW(Math.max(min, Math.round(el.getBoundingClientRect().width)));
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [min]);
  return [ref, w || min];
}

/** Smooth line through the points that never overshoots (monotone cubic, Fritsch–Carlson): no dips below zero. */
function smoothPath(pts) {
  const n = pts.length;
  const f = (v) => v.toFixed(1);
  if (!n) return "";
  if (n < 3) return pts.map(([x, y], i) => `${i ? "L" : "M"}${f(x)},${f(y)}`).join("");
  const dx = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / (dx[i] || 1); }
  const t = [m[0]];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  t[n - 1] = m[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], h = a * a + b * b;
    if (h > 9) { const k = 3 / Math.sqrt(h); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${f(pts[i][0] + h)},${f(pts[i][1] + t[i] * h)} ${f(pts[i + 1][0] - h)},${f(pts[i + 1][1] - t[i + 1] * h)} ${f(pts[i + 1][0])},${f(pts[i + 1][1])}`;
  }
  return d;
}

/** Value bubble above a point: dark, with a small pointer; kept inside the chart's width. */
function Bubble({ x, y, width, children }) {
  const left = Math.min(Math.max(x, 64), width - 64);
  return (
    <div role="status" className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-center text-xs text-white shadow-lg"
      style={{ left, top: y - 12 }}>
      {children}
      <span aria-hidden="true" className="absolute left-1/2 top-full h-2 w-2 -translate-x-1/2 -translate-y-1 rotate-45 bg-ink" style={{ marginLeft: x - left }} />
    </div>
  );
}

/** Sparkline: a quiet smooth line of a daily series with a soft fill; the last point marked. */
export function Sparkline({ values, width = 96, height = 32 }) {
  const id = useId().replace(/:/g, "");
  if (!values?.length) return null;
  const max = Math.max(1, ...values);
  const x = (i) => (values.length === 1 ? width / 2 : (i / (values.length - 1)) * (width - 6) + 3);
  const y = (v) => height - 4 - (v / max) * (height - 8);
  const pts = values.map((v, i) => [x(i), y(v)]);
  const d = smoothPath(pts);
  return (
    <svg width={width} height={height} aria-hidden="true" className="overflow-visible">
      <defs><linearGradient id={`sp${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={ACCENT} stopOpacity="0.22" /><stop offset="1" stopColor={ACCENT} stopOpacity="0" /></linearGradient></defs>
      <path d={`${d}L${x(values.length - 1)},${height}L${x(0)},${height}Z`} fill={`url(#sp${id})`} />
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

/**
 * Smooth area chart of one daily series: a curved indigo line over a soft gradient that fades to nothing, a hairline
 * grid, and a value bubble on the day under the pointer or finger (or chosen with the arrow keys).
 */
export function TrendChart({ days, valueKey = "completed", format = (v) => String(v), label }) {
  const [box, W] = useWidth();
  const [hover, setHover] = useState(null);
  const gid = useId().replace(/:/g, "");
  const H = 232;
  const vals = days.map((d) => d[valueKey] ?? 0);
  const max = Math.max(1, ...vals);
  const step = niceStep(max * 1.15);
  const top = Math.ceil((max * 1.15) / step) * step;   // headroom above the highest point for its label
  const ticks = []; for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);
  const P = { l: Math.max(28, Math.max(...ticks.map((v) => format(v).length)) * 6.6 + 12), r: 14, t: 20, b: 30 };
  const pw = W - P.l - P.r, ph = H - P.t - P.b;
  const x = (i) => P.l + (days.length === 1 ? pw / 2 : (i / (days.length - 1)) * pw);
  const y = (v) => P.t + ph - (v / top) * ph;
  const line = smoothPath(vals.map((v, i) => [x(i), y(v)]));
  // x labels: estimate each label's width (11px text), keep every n-th day so neighbours have room, always show the
  // last day, and drop any label that would touch the one before it (labels at the ends are anchored inwards).
  const labelText = (d) => fmtDate(d.date).slice(4);
  const textW = (s) => s.length * 6.4;
  const perDay = days.length > 1 ? pw / (days.length - 1) : pw;
  const every = Math.max(1, Math.ceil((textW(labelText(days[0] ?? { date: "2026-01-01" })) + 14) / (perDay || 1)));
  const anchorOf = (i) => (i === 0 && days.length > 1 ? "start" : i === days.length - 1 && days.length > 1 ? "end" : "middle");
  const span = (i) => {
    const w = textW(labelText(days[i])), a = anchorOf(i), cx = x(i);
    return a === "start" ? [cx, cx + w] : a === "end" ? [cx - w, cx] : [cx - w / 2, cx + w / 2];
  };
  const shownX = (() => {
    if (!days.length) return new Set();
    const keep = [];
    for (let i = 0; i < days.length - 1; i++) {
      if (i % every) continue;
      if (keep.length && span(i)[0] < span(keep.at(-1))[1] + 10) continue;
      keep.push(i);
    }
    const last = days.length - 1;
    while (keep.length && span(last)[0] < span(keep.at(-1))[1] + 10) keep.pop();
    keep.push(last);
    return new Set(keep);
  })();
  const peak = vals.indexOf(Math.max(...vals));
  const pick = (clientX, el) => {
    const r = el.getBoundingClientRect();
    const i = Math.round(((clientX - r.left - P.l) / (pw || 1)) * (days.length - 1));
    setHover(Math.max(0, Math.min(days.length - 1, i)));
  };
  const onKey = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setHover((h) => Math.max(0, Math.min(days.length - 1, (h ?? (e.key === "ArrowRight" ? -1 : days.length)) + (e.key === "ArrowRight" ? 1 : -1))));
    } else if (e.key === "Escape") setHover(null);
  };
  if (!days.length) return <p className="py-10 text-center text-sm text-muted">No days in this period.</p>;
  return (
    <div ref={box} className="relative" onMouseLeave={() => setHover(null)}>
      <svg width={W} height={H} role="img" aria-label={`${label}. Use the left and right arrow keys to read each day.`} tabIndex={0}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onKeyDown={onKey} onBlur={() => setHover(null)}
        className="focus-ring block touch-pan-y rounded-lg">
        <defs>
          <linearGradient id={`tc${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={ACCENT} stopOpacity="0.24" />
            <stop offset="0.7" stopColor={ACCENT} stopOpacity="0.05" />
            <stop offset="1" stopColor={ACCENT} stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth="1" />
            <text x={P.l - 10} y={y(v) + 4} textAnchor="end" fontSize="11" fill={MUTED} style={{ fontVariantNumeric: "tabular-nums" }}>{format(v)}</text>
          </g>
        ))}
        {days.map((d, i) => shownX.has(i) && (
          <text key={d.date} x={x(i)} y={H - 9} textAnchor={anchorOf(i)}
            fontSize="11" fill={hover === i ? INK : MUTED} fontWeight={hover === i ? 600 : 400}>{labelText(d)}</text>
        ))}
        <path d={`${line}L${x(days.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={`url(#tc${gid})`} />
        <path d={line} fill="none" stroke={ACCENT} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {vals[peak] > 0 && hover == null && (
          <g>
            <circle cx={x(peak)} cy={y(vals[peak])} r="4.5" fill="#fff" stroke={ACCENT} strokeWidth="2.5" />
            <text x={x(peak)} y={y(vals[peak]) - 11} textAnchor="middle" fontSize="11" fontWeight="600" fill={INK}>{format(vals[peak])}</text>
          </g>
        )}
        {hover != null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={P.t + ph} stroke={ACCENT} strokeOpacity="0.35" strokeWidth="1" />
            <circle cx={x(hover)} cy={y(vals[hover])} r="9" fill={ACCENT} opacity="0.14" />
            <circle cx={x(hover)} cy={y(vals[hover])} r="5" fill={ACCENT} stroke="#fff" strokeWidth="2.5" />
          </g>
        )}
      </svg>
      {hover != null && (
        <Bubble x={x(hover)} y={y(vals[hover])} width={W}>
          <div className="text-sm font-semibold leading-tight">{format(vals[hover])}</div>
          <div className="text-[11px] text-white/75">{fmtDate(days[hover].date)}</div>
        </Bubble>
      )}
    </div>
  );
}

const niceStep = (max) => {
  const raw = max / 4, pow = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
};

/**
 * Ranked horizontal bars, one hue, largest first: rank, avatar (or a branch dot), name, a rounded bar on a pale
 * track, the value at the end. Tap / click a row to open it.
 */
export function RankedBars({ rows, format = (v) => String(v), onPick, empty = "Nothing to show yet.", max: fixedMax }) {
  const [hover, setHover] = useState(null);
  const max = fixedMax ?? Math.max(1, ...rows.map((r) => r.value ?? 0));
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ol className="space-y-1">
      {rows.map((r, i) => {
        const pct = r.value == null ? 0 : Math.max(r.value > 0 ? 3 : 0, (r.value / max) * 100);
        const Row = onPick ? "button" : "div";
        return (
          <li key={r.id}>
            <Row onClick={onPick ? () => onPick(r.id) : undefined} onMouseEnter={() => setHover(r.id)} onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(r.id)} onBlur={() => setHover(null)}
              className={`grid min-h-11 w-full grid-cols-[minmax(6.5rem,11rem)_minmax(0,1fr)] items-center gap-3 rounded-xl px-2 text-left md:min-h-10 ${onPick ? "focus-ring transition-colors hover:bg-panel" : ""}`}
              aria-label={`${i + 1}. ${r.label}: ${r.value == null ? "no data" : format(r.value)}`}>
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <span className="w-4 shrink-0 text-right text-xs font-medium tabular-nums text-muted">{i + 1}</span>
                {r.dot
                  ? <span className="grid h-6 w-6 shrink-0 place-items-center"><span className="h-2.5 w-2.5 rounded-full" style={{ background: r.dot }} aria-hidden="true" /></span>
                  : <Avatar name={r.label} size="xs" />}
                <span className="truncate font-medium">{r.label}</span>
              </span>
              <span className="flex min-w-0 items-center gap-3">
                <span className="relative h-2.5 min-w-0 flex-1 overflow-hidden rounded-full" style={{ background: ACCENT_TRACK }}>
                  <span className="absolute inset-y-0 left-0 rounded-full transition-[width,opacity] duration-500"
                    style={{ width: `${pct}%`, background: `linear-gradient(90deg, #7b86f0, ${ACCENT})`, opacity: hover && hover !== r.id ? 0.5 : 1 }} />
                </span>
                <span className="w-14 shrink-0 text-right text-sm font-semibold tabular-nums text-ink">{r.value == null ? "—" : format(r.value)}</span>
              </span>
            </Row>
          </li>
        );
      })}
    </ol>
  );
}

/** One whole split into outcome parts (rounded segmented bar with hairline gaps), with a hover readout. */
export function OutcomeBar({ s, height = 10 }) {
  const [hover, setHover] = useState(null);
  const parts = OUTCOMES.map((o) => ({ ...o, n: outcomeValue(s, o.key) })).filter((p) => p.n > 0);
  const total = parts.reduce((n, p) => n + p.n, 0);
  if (!total) return <div className="rounded-full bg-panel" style={{ height }} aria-label="No bookings" />;
  return (
    <div className="relative">
      <div className="flex gap-[3px] overflow-hidden rounded-full" style={{ height }} role="img"
        aria-label={parts.map((p) => `${p.label} ${p.n}`).join(", ")}>
        {parts.map((p) => (
          <div key={p.key} onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)}
            className="h-full rounded-full transition-opacity"
            style={{ width: `${(p.n / total) * 100}%`, background: p.color, opacity: hover && hover.key !== p.key ? 0.4 : 1 }} />
        ))}
      </div>
      {hover && (
        <div className="pointer-events-none absolute right-0 top-full z-10 mt-1.5 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg">
          <span className="font-semibold">{hover.n}</span> <span className="text-white/75">{hover.label.toLowerCase()} · {Math.round((hover.n / total) * 100)}%</span>
        </div>
      )}
    </div>
  );
}

export function OutcomeLegend() {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-muted" aria-label="Legend">
      {OUTCOMES.map((o) => (
        <li key={o.key} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: o.color }} aria-hidden="true" />{o.label}</li>
      ))}
    </ul>
  );
}

/** How many of each star: 5★ down to 1★, slim amber bars with the share at the end. */
export function StarBars({ counts }) {
  const total = counts.reduce((n, x) => n + x, 0);
  const max = Math.max(1, ...counts);
  return (
    <ul className="space-y-2">
      {[5, 4, 3, 2, 1].map((k) => {
        const n = counts[k - 1];
        return (
          <li key={k} className="grid grid-cols-[2.25rem_minmax(0,1fr)_2.75rem] items-center gap-3 text-xs" aria-label={`${k} stars: ${n}`}>
            <span className="flex items-center gap-1 font-medium text-ink">{k}<StarIcon size={12} /></span>
            <span className="h-1.5 overflow-hidden rounded-full" style={{ background: STAR_TRACK }}>
              <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${(n / max) * 100}%`, background: STAR }} />
            </span>
            <span className="text-right tabular-nums text-muted">{total ? `${Math.round((n / total) * 100)}%` : "—"}</span>
          </li>
        );
      })}
    </ul>
  );
}

const STAR_PATH = "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z";
function StarIcon({ size = 12 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR_PATH} fill={STAR} /></svg>;
}

/** Five stars, filled to the average (to the tenth). */
export function Stars({ value, size = 16 }) {
  const v = value ?? 0;
  return (
    <span className="inline-flex gap-px" aria-label={value == null ? "No rating yet" : `${value.toFixed(1)} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, v - i));
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <defs><linearGradient id={`st${i}-${Math.round(fill * 100)}`}><stop offset={`${fill * 100}%`} stopColor={STAR} /><stop offset={`${fill * 100}%`} stopColor="#e6e9f0" /></linearGradient></defs>
            <path d={STAR_PATH} fill={`url(#st${i}-${Math.round(fill * 100)})`} />
          </svg>
        );
      })}
    </span>
  );
}

export { compactRupees as money };
