import { useEffect, useRef, useState } from "react";
import { Table2, BarChart3 } from "lucide-react";
import { fmtDate } from "../lib/time.js";
import { CHART_STATES } from "../lib/dashboard.js";

// Stacked bars: bookings per day for the last 7 days, split by outcome (default) or by any series passed in
// (the dashboard passes one per branch). Outcome colours come from the shared palette and were checked with the
// dataviz validator (light surface): neighbours pass the colour-blind and normal-vision checks. Cancelled is grey
// on purpose. Totals are written on each bar, there is a legend and a table view — colour is never the only cue.
export const OUTCOME_SERIES = [
  { key: "completed", label: "Completed", color: "#16a34a" },
  { key: "booked", label: "Still booked", color: "#2563eb" },
  { key: "no_show", label: "No-show", color: "#d97706" },
  { key: "cancelled", label: "Cancelled", color: "#64748b" },
].filter((s) => CHART_STATES.includes(s.key));

const INK = "#16162e", MUTED = "#5d6080", GRID = "#eceef6";
// Axis text is 12px (it was 10–10.5px, too small on a phone): a little more room on the left and at the bottom for it
const H = 224, PAD = { l: 32, r: 8, t: 18, b: 30 };
const bookings = (n) => `${n} booking${n === 1 ? "" : "s"}`;

export default function WeekChart({ days, series = OUTCOME_SERIES, label = "Bookings per day, last 7 days" }) {
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  // Draw at the real width (no scaling), so text stays readable on a phone.
  const box = useRef(null);
  const [W, setW] = useState(560);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [table]);
  const keys = series.map((s) => s.key);
  const total = (d) => keys.reduce((s, k) => s + (d[k] ?? 0), 0);
  const max = Math.max(1, ...days.map(total));
  const step = max <= 4 ? 1 : max <= 10 ? 2 : Math.ceil(max / 5);
  const top = Math.ceil(max / step) * step;
  const plotW = W - PAD.l - PAD.r, plotH = H - PAD.t - PAD.b;
  const colW = plotW / days.length;
  const barW = Math.min(36, colW * 0.56);
  const y = (v) => PAD.t + plotH - (v / top) * plotH;
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  const sum = days.reduce((s, d) => s + total(d), 0);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
              {s.label}
            </li>
          ))}
        </ul>
        <button onClick={() => setTable(!table)} className="focus-ring touch-hit ml-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-3 py-1 text-xs hover:bg-panel md:min-h-7">
          {table ? <><BarChart3 size={14} /> Show as chart</> : <><Table2 size={14} /> Show as table</>}
        </button>
      </div>

      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead><tr className="text-muted"><th className="py-2 pr-2 font-medium">Day</th>{series.map((s) => <th key={s.key} className="px-2 py-2 text-right font-medium">{s.label}</th>)}<th className="py-2 pl-2 text-right font-medium">Total</th></tr></thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.date} className="border-t border-line">
                  <td className="py-2 pr-2">{fmtDate(d.date)}</td>
                  {series.map((s) => <td key={s.key} className="px-2 py-2 text-right">{d[s.key] ?? 0}</td>)}
                  <td className="py-2 pl-2 text-right font-medium">{total(d)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={box} className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label={`${label}, ${sum} in total. Use "Show as table" for the numbers.`}>
            {ticks.map((v) => (
              <g key={v}>
                <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth="1" />
                <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill={MUTED}>{v}</text>
              </g>
            ))}
            {days.map((d, i) => {
              const cx = PAD.l + colW * i + colW / 2;
              const x = cx - barW / 2;
              let acc = 0;
              const parts = series.filter((s) => (d[s.key] ?? 0) > 0);
              const t = total(d);
              return (
                <g key={d.date}>
                  <g className="bar-grow" style={{ animationDelay: `${i * 70}ms` }}>
                  {parts.map((s, j) => {
                    const v = d[s.key];
                    const y0 = y(acc), y1 = y(acc + v);
                    acc += v;
                    const h = Math.max(0, y0 - y1 - (j < parts.length - 1 ? 2 : 0)); // 2px surface gap between segments
                    const isTop = j === parts.length - 1;
                    return isTop ? (
                      <path key={s.key} fill={s.color}
                        d={`M${x},${y1 + h} V${y1 + 4} Q${x},${y1} ${x + 4},${y1} H${x + barW - 4} Q${x + barW},${y1} ${x + barW},${y1 + 4} V${y1 + h} Z`} />
                    ) : <rect key={s.key} x={x} y={y0 - h} width={barW} height={h} fill={s.color} />;
                  })}
                  </g>
                  {t > 0 && <text className="bar-label" style={{ animationDelay: `${i * 70 + 380}ms` }} x={cx} y={y(t) - 6} textAnchor="middle" fontSize="12" fontWeight="600" fill={INK}>{t}</text>}
                  <text x={cx} y={H - 9} textAnchor="middle" fontSize="12" fill={hover === i ? INK : MUTED}>{fmtDate(d.date).slice(0, 3)}</text>
                  {/* hit target: the whole column, bigger than the bar */}
                  <rect x={PAD.l + colW * i} y={PAD.t} width={colW} height={plotH + PAD.b} fill="transparent" tabIndex={0}
                    aria-label={`${fmtDate(d.date)}: ${bookings(t)} — ${series.map((s) => `${d[s.key] ?? 0} ${s.label}`).join(", ")}`}
                    onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                    style={{ outline: "none", cursor: "default" }} />
                </g>
              );
            })}
            {hover != null && <rect x={PAD.l + colW * hover + 2} y={PAD.t} width={colW - 4} height={plotH} fill={INK} opacity="0.04" pointerEvents="none" rx="8" />}
          </svg>
          {hover != null && (
            <div role="status" className="pointer-events-none absolute top-0 z-10 w-44 rounded-xl border border-line bg-surface p-3 text-xs shadow-[0_8px_24px_-8px_rgb(22_22_46/.2)]"
              style={{ left: `clamp(0px, calc(${((PAD.l + colW * hover + colW / 2) / W) * 100}% - 5.5rem), calc(100% - 11rem))` }}>
              <div className="mb-1 font-medium">{fmtDate(days[hover].date)} · {bookings(total(days[hover]))}</div>
              {series.map((s) => (
                <div key={s.key} className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
                  <span className="text-muted">{s.label}</span>
                  <span className="ml-auto font-medium">{days[hover][s.key] ?? 0}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
