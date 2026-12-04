import { useState } from "react";
import { useStore } from "../store.jsx";
import { fmtDate } from "../lib/time.js";
import { StatePill } from "./ui.jsx";
import { apptMinutes } from "../lib/rules.js";

// The reference's inner table: a count circle, a few columns, and pastel state pills with a round badge.
export default function MiniTable({ title, rows, first, onOpen, empty = "Nothing yet." }) {
  const { db, t } = useStore();
  const [all, setAll] = useState(false);
  return (
    <div className="rounded-2xl bg-panel p-2">
      <div className="grid grid-cols-[1.3fr_1fr_1.4fr] items-center gap-2 px-2 py-2 text-xs text-muted">
        <span className="flex items-center gap-2 font-medium text-ink">
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-accent-soft px-1 text-xs font-semibold text-accent-ink">{rows.length}</span>
          {title}
        </span>
        <span>When</span>
        <span>State</span>
      </div>
      <div className="space-y-1">
        {rows.slice(0, all ? rows.length : 3).map((x) => {
          const svc = db.services.find((s) => s.id === x.service);
          return (
            <button
              key={x.id}
              onClick={() => onOpen?.(x.id)}
              className="focus-ring grid min-h-11 w-full grid-cols-[1.3fr_1fr_1.4fr] items-center gap-2 rounded-xl bg-surface px-2 py-1.5 text-left text-xs transition-shadow hover:shadow-sm md:min-h-10"
            >
              <span className="truncate">{first(x)}</span>
              <span className="text-muted">{fmtDate(x.date)} · {t(x.start)}</span>
              <span><StatePill state={x.state} badge={apptMinutes(db, x)} /></span>
            </button>
          );
        })}
        {!rows.length && <div className="px-2 py-3 text-xs text-muted">{empty}</div>}
        {rows.length > 3 && (
          <button onClick={() => setAll(!all)} className="focus-ring mt-1 inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-medium text-link hover:underline md:min-h-10">
            {all ? "Show less" : `Show ${rows.length - 3} more`}
          </button>
        )}
      </div>
    </div>
  );
}
