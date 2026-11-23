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
      <div className={`flex items-center rounded-2xl border bg-panel transition focus-within:border-accent focus-within:bg-white ${notTest ? "border-[#f3b8c4]" : "border-line"}`}>
        <span className="select-none border-r border-line px-3.5 py-2.5 text-sm font-medium text-muted">+91</span>
        <input
          autoFocus={autoFocus}
          inputMode="numeric"
          autoComplete="off"
          value={spaced(value)}
          onChange={(e) => onChange(tenDigits(e.target.value))}
          placeholder="90000 00009"
          aria-label="Phone number, 10 digits"
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm tracking-wide outline-none"
        />
        <span className={`px-3 text-[11px] tabular-nums ${value.length === 10 ? "text-[#1d6f4d]" : "text-muted"}`}>{value.length}/10</span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className={notTest ? "text-[#9f1d3a]" : "text-muted"}>
          {notTest ? "That looks like a real number. The prototype only takes test numbers (90000 00xxx)." : "Prototype: test numbers only (90000 00xxx)."}
        </span>
        <button type="button" onClick={() => onChange(nextTest())} className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
          <Wand2 size={12} /> Use a test number
        </button>
      </div>
    </div>
  );
}
