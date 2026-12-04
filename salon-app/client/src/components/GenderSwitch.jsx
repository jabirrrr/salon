// Men / Women (/ All) choice, used by the booking form and the customer record. Values match customers.gender
// (migration 011): "men" | "women" | "all". value "" = not chosen yet.
const CHOICES = [
  { value: "men", label: "Men" },
  { value: "women", label: "Women" },
  { value: "all", label: "All" },
];

export default function GenderSwitch({ value, onChange, label = "Services for", withAll = true, size = "md" }) {
  const choices = withAll ? CHOICES : CHOICES.slice(0, 2);
  const pad = size === "sm" ? "min-h-11 px-3 text-xs md:min-h-10" : "min-h-11 px-4 text-sm md:min-h-10";
  return (
    <div className="flex flex-wrap gap-1 rounded-xl bg-panel p-1" role="radiogroup" aria-label={label}>
      {choices.map((c) => (
        <button key={c.value} type="button" role="radio" aria-checked={value === c.value} onClick={() => onChange(c.value)}
          className={`focus-ring flex-1 rounded-lg font-medium transition ${pad} ${value === c.value ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink"}`}>
          {c.label}
        </button>
      ))}
    </div>
  );
}
