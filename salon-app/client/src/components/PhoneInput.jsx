import { Wand2 } from "lucide-react";
import { useStore } from "../store.jsx";
import { isFakePhone } from "../lib/time.js";

// Phone box with a fixed +91 and automatic "90000 00009" spacing. The value is 10 digits only.
// If someone pastes "+91 …" or "91…", the country code is removed. Prototype: test numbers only.
export const tenDigits = (raw) => {
  let d = String(raw).replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  return d.slice(0, 10);
};
const spaced = (d) => (d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d);

export default function PhoneInput({ value, onChange, autoFocus }) {
  const { db, user } = useStore();
  const full = value.length === 10 ? `+91${value}` : null;
  const notTest = full && !isFakePhone(full);

  // First unused test number for this salon (+91 90000 00004, 00005, …)
  const nextTest = () => {
    for (let n = 4; n < 1000; n++) {
      const d = `9000000${String(n).padStart(3, "0")}`;
      const e164 = `+91${d}`;
      // skip numbers already used by a customer or a branch (branch numbers 101–106)
      if (!db.customers.some((c) => c.org === user.org && c.phone === e164) && !db.branches.some((b) => b.phone === e164)) return d;
    }
    return "";
  };

  return (
    <div>
      <div className={`flex h-11 items-center rounded-lg border bg-surface transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 md:h-10 ${notTest ? "border-[#fecaca]" : "border-line hover:border-line-strong"}`}>
        <span className="select-none border-r border-line px-3.5 text-sm font-medium text-muted">+91</span>
        <input
          autoFocus={autoFocus}
          inputMode="numeric"
          autoComplete="off"
          value={spaced(value)}
          onChange={(e) => onChange(tenDigits(e.target.value))}
          placeholder="90000 00009"
          aria-label="Phone number, 10 digits"
          className="min-w-0 flex-1 bg-transparent px-3 text-base tracking-wide outline-none md:text-sm"
        />
        <span className={`px-3 text-xs tabular-nums ${value.length === 10 ? "text-success" : "text-muted"}`}>{value.length}/10</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className={notTest ? "text-danger" : "text-muted"}>
          {notTest ? "That looks like a real number. The prototype only takes test numbers (90000 00xxx)." : "Prototype: test numbers only (90000 00xxx)."}
        </span>
        <button type="button" onClick={() => onChange(nextTest())} className="inline-flex items-center gap-1 font-medium text-link hover:underline">
          <Wand2 size={14} /> Use a test number
        </button>
      </div>
    </div>
  );
}
