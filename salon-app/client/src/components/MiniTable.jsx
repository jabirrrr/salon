import { useState } from "react";
import { useStore } from "../store.jsx";
import { fmtDate } from "../lib/time.js";
import { StatePill } from "./ui.jsx";
import { apptMinutes } from "../lib/rules.js";

// The reference's inner table: a count circle, a few columns, and pastel state pills with a round badge.
// It sizes itself to its card, not the screen (container query, UI audit 2026-12-05): in a narrow card each booking
// is two lines (name or service over the date, the state on the right), so the date stays on one line and short names
// are not cut; from 24rem wide it is three columns (what | when | state).
const COLS = "grid-cols-[minmax(0,1fr)_auto] @sm:grid-cols-[minmax(0,1fr)_8.5rem_7rem]";

export default function MiniTable({ title, rows, first, onOpen, empty = "Nothing yet." }) {
  const { db, t } = useStore();
  const [all, setAll] = useState(false);
  return (
    <div className="@container rounded-2xl bg-panel p-2">
      <div className={`grid ${COLS} items-center gap-2 px-2 py-2 text-xs text-muted`}>
        <span className="flex items-center gap-2 font-medium text-ink">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-accent-soft text-xs text-accent">{rows.length}</span>
          {title}
        </span>
        <span className="hidden @sm:block">When</span>
        <span className="hidden @sm:block">State</span>
      </div>
      <div className="space-y-1">
        {rows.slice(0, all ? rows.length : 3).map((x) => {
          const what = first(x);
          return (
            <button
              key={x.id}
              onClick={() => onOpen?.(x.id)}
              className={`focus-ring grid w-full ${COLS} min-h-11 items-center gap-x-2 gap-y-0.5 rounded-xl bg-white px-2 py-1.5 text-left text-xs transition hover:shadow-sm @sm:py-2`}
            >
              <span className="col-start-1 row-start-1 min-w-0 truncate" title={what}>{what}</span>
              <span className="col-start-1 row-start-2 whitespace-nowrap text-muted @sm:col-start-2 @sm:row-start-1">{fmtDate(x.date)} · {t(x.start)}</span>
              <span className="col-start-2 row-span-2 row-start-1 @sm:col-start-3 @sm:row-span-1"><StatePill state={x.state} badge={apptMinutes(db, x)} /></span>
            </button>
          );
        })}
        {!rows.length && <div className="px-2 py-3 text-xs text-muted">{empty}</div>}
        {rows.length > 3 && (
          <button onClick={() => setAll(!all)} className="focus-ring touch-hit mt-1 inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-medium text-link hover:underline md:min-h-8">
            {all ? "Show less" : `Show ${rows.length - 3} more`}
          </button>
        )}
      </div>
    </div>
  );
}
