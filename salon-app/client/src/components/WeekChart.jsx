import { useEffect, useRef, useState } from "react";
import { Table2, BarChart3 } from "lucide-react";
import { fmtDate } from "../lib/time.js";
import { CHART_STATES } from "../lib/dashboard.js";

// Stacked bars: bookings per day for the last 7 days, split by what happened to them.
// Colours checked with the dataviz validator (light surface): every adjacent pair passes the colour-blind
// and normal-vision checks. Green is below 3:1 against white, so totals are written on each bar, there is a
// legend, and a table view — colour is never the only way to read it.
const SERIES = {
  completed: { label: "Completed", color: "#1baf7a" },
  booked: { label: "Still booked", color: "#2a78d6" },
  cancelled: { label: "Cancelled", color: "#eb6834" },
  no_show: { label: "No-show", color: "#6250d6" },
};

const H = 220, PAD = { l: 28, r: 8, t: 18, b: 26 };

export default function WeekChart({ days }) {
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
  const total = (d) => CHART_STATES.reduce((s, k) => s + d[k], 0);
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
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
          {CHART_STATES.map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[k].color }} aria-hidden="true" />
              {SERIES[k].label}
            </li>
          ))}
        </ul>
        <button onClick={() => setTable(!table)} className="focus-ring ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1 text-xs hover:bg-panel">
          {table ? <><BarChart3 size={13} /> Show as chart</> : <><Table2 size={13} /> Show as table</>}
        </button>
      </div>

      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead><tr className="text-muted"><th className="py-1.5 pr-2 font-medium">Day</th>{CHART_STATES.map((k) => <th key={k} className="px-2 py-1.5 text-right font-medium">{SERIES[k].label}</th>)}<th className="py-1.5 pl-2 text-right font-medium">Total</th></tr></thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.date} className="border-t border-line">
                  <td className="py-1.5 pr-2">{fmtDate(d.date)}</td>
                  {CHART_STATES.map((k) => <td key={k} className="px-2 py-1.5 text-right">{d[k]}</td>)}
                  <td className="py-1.5 pl-2 text-right font-semibold">{total(d)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={box} className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label={`Bookings per day, last 7 days, ${sum} in total. Use "Show as table" for the numbers.`}>
            {ticks.map((v) => (
              <g key={v}>
                <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="#eedcc0" strokeWidth="1" />
                <text x={PAD.l - 6} y={y(v) + 3.5} textAnchor="end" fontSize="10" fill="#6f5444">{v}</text>
              </g>
            ))}
            {days.map((d, i) => {
              const cx = PAD.l + colW * i + colW / 2;
              const x = cx - barW / 2;
              let acc = 0;
              const parts = CHART_STATES.filter((k) => d[k] > 0);
              const t = total(d);
              return (
                <g key={d.date}>
                  <g className="bar-grow" style={{ animationDelay: `${i * 70}ms` }}>
                  {parts.map((k, j) => {
                    const y0 = y(acc), y1 = y(acc + d[k]);
                    acc += d[k];
                    const h = Math.max(0, y0 - y1 - (j < parts.length - 1 ? 2 : 0)); // 2px surface gap between segments
                    const isTop = j === parts.length - 1;
                    return isTop ? (
                      <path key={k} fill={SERIES[k].color}
                        d={`M${x},${y1 + h} V${y1 + 4} Q${x},${y1} ${x + 4},${y1} H${x + barW - 4} Q${x + barW},${y1} ${x + barW},${y1 + 4} V${y1 + h} Z`} />
                    ) : <rect key={k} x={x} y={y0 - h} width={barW} height={h} fill={SERIES[k].color} />;
                  })}
                  </g>
                  {t > 0 && <text className="bar-label" style={{ animationDelay: `${i * 70 + 380}ms` }} x={cx} y={y(t) - 5} textAnchor="middle" fontSize="11" fontWeight="600" fill="#2b1810">{t}</text>}
                  <text x={cx} y={H - 8} textAnchor="middle" fontSize="10.5" fill={hover === i ? "#2b1810" : "#6f5444"}>{fmtDate(d.date).slice(0, 3)}</text>
                  {/* hit target: the whole column, bigger than the bar */}
                  <rect x={PAD.l + colW * i} y={PAD.t} width={colW} height={plotH + PAD.b} fill="transparent" tabIndex={0}
                    aria-label={`${fmtDate(d.date)}: ${t} bookings — ${CHART_STATES.map((k) => `${d[k]} ${SERIES[k].label.toLowerCase()}`).join(", ")}`}
                    onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                    style={{ outline: "none", cursor: "default" }} />
                </g>
              );
            })}
            {hover != null && <rect x={PAD.l + colW * hover + 2} y={PAD.t} width={colW - 4} height={plotH} fill="#2b1810" opacity="0.04" pointerEvents="none" rx="8" />}
          </svg>
          {hover != null && (
            <div role="status" className="pointer-events-none absolute top-0 z-10 w-40 rounded-lg border border-line bg-surface p-2.5 text-xs shadow-[0_8px_24px_-8px_rgb(33_28_53/.2)]"
              style={{ left: `clamp(0px, calc(${((PAD.l + colW * hover + colW / 2) / W) * 100}% - 5rem), calc(100% - 10rem))` }}>
              <div className="mb-1 font-semibold">{fmtDate(days[hover].date)} · {total(days[hover])} bookings</div>
              {CHART_STATES.map((k) => (
                <div key={k} className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm" style={{ background: SERIES[k].color }} aria-hidden="true" />
                  <span className="text-muted">{SERIES[k].label}</span>
                  <span className="ml-auto font-medium">{days[hover][k]}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
