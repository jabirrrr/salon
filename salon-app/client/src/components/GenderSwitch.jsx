// Men / Women (/ All) choice, used by the booking form and the customer record. Values match customers.gender
// (migration 011): "men" | "women" | "all". value "" = not chosen yet.
const CHOICES = [
  { value: "men", label: "Men" },
  { value: "women", label: "Women" },
  { value: "all", label: "All" },
];
// The customer's own answer (developer 2026-12-09): Man / Woman / Other, stored as men / women / all (Other sees every service)
const PERSON = [
  { value: "men", label: "Man" },
  { value: "women", label: "Woman" },
  { value: "all", label: "Other" },
];

export default function GenderSwitch({ value, onChange, label = "Services for", withAll = true, size = "md", person = false }) {
  const choices = person ? PERSON : withAll ? CHOICES : CHOICES.slice(0, 2);
  const pad = size === "sm" ? "min-h-9 px-3 text-xs" : "min-h-10 px-4 text-sm";
  return (
    <div className="flex flex-wrap gap-1 rounded-xl bg-panel p-1" role="radiogroup" aria-label={label}>
      {choices.map((c) => (
        <button key={c.value} type="button" role="radio" aria-checked={value === c.value} onClick={() => onChange(c.value)}
          className={`focus-ring touch-hit flex-1 rounded-lg font-medium transition ${pad} ${value === c.value ? "bg-ink text-white shadow-btn" : "text-muted hover:text-ink"}`}>
          {c.label}
        </button>
      ))}
    </div>
  );
}
