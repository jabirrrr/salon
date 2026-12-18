// Scene 4 — "Chairs, mirrors and the product wall". The real service form (ServiceModal + checkServiceForm in
// salon-app/client): name, minutes, buffer, price, who it's for, category, description, where it is offered and whether
// WhatsApp can book it. "Start from the sample menu" loads the 70-item sample list; every sample price is flagged until
// the owner changes it. Later: POST /api/services for each one.
import { useMemo, useState } from "react";
import { BookOpen, ChevronDown, PenLine, Plus, Trash2 } from "lucide-react";
import GlassPanel, { PanelFooter } from "../ui/GlassPanel.jsx";
import { Field, Input, Select, Switch, TextArea, fid, focusField } from "../ui/fields.jsx";
import { flow, useFlow } from "../onboarding/store.js";
import { AUDIENCES, BUFFER_CHOICES, CATEGORY_ORDER, NO_CATEGORY, SERVICE_LIMITS, checkMenu, emptyService, groupByCategory, samplePricesLeft } from "../lib/rules.js";
import { SAMPLE_MENU } from "../lib/sampleMenu.js";
import { rupees } from "../lib/time.js";

const catOf = (s) => s.category?.trim() || NO_CATEGORY;
const digits = (v, max) => v.replace(/[^\d]/g, "").slice(0, max);

function ChoiceCards({ onSample, onEmpty }) {
  return (
    <div className="grid gap-3">
      <button type="button" onClick={onSample} className="focus-ring flex gap-4 rounded-2xl border hairline bg-white/60 p-4 text-left transition-colors hover:bg-white">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-bronze" aria-hidden="true"><BookOpen size={18} /></span>
        <span>
          <span className="block font-medium">Start from the sample menu</span>
          <span className="t-help mt-1 block">70 common services in 12 categories, from haircuts to groom styling. The prices are only samples: check each one.</span>
        </span>
      </button>
      <button type="button" onClick={onEmpty} className="focus-ring flex gap-4 rounded-2xl border hairline bg-white/60 p-4 text-left transition-colors hover:bg-white">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-bronze" aria-hidden="true"><PenLine size={18} /></span>
        <span>
          <span className="block font-medium">Start empty</span>
          <span className="t-help mt-1 block">Add your services one by one.</span>
        </span>
      </button>
    </div>
  );
}

function ServiceEditor({ s, errors, branches, onChange, onRemove, onDone }) {
  const k = `service.${s.key}`;
  const e = (f) => errors[`${k}.${f}`];
  return (
    <div className="space-y-4 px-3 pb-4 pt-1">
      <Field id={fid(`${k}.name`)} label="Service name" error={e("name")}>
        <Input id={fid(`${k}.name`)} value={s.name} onChange={(v) => onChange({ name: v })} maxLength={SERVICE_LIMITS.nameMax} placeholder="For example: Beard trim" error={e("name")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id={fid(`${k}.minutes`)} label="Minutes" help="Time in the chair" error={e("minutes")}>
          <Input id={fid(`${k}.minutes`)} value={String(s.minutes ?? "")} inputMode="numeric" placeholder="45"
            onChange={(v) => onChange({ minutes: digits(v, 3) })} error={e("minutes")} help="Time in the chair" />
        </Field>
        <Field id={fid(`${k}.buffer`)} label="Buffer after" help="Clean-up time" error={e("buffer")}>
          <Select id={fid(`${k}.buffer`)} value={String(s.buffer ?? 0)} onChange={(v) => onChange({ buffer: Number(v) })} help="Clean-up time" error={e("buffer")}
            options={BUFFER_CHOICES.map((m) => ({ value: String(m), label: m ? `${m} min` : "None" }))} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field id={fid(`${k}.price`)} label="Price (₹)" help={s.sample ? "Sample price: check it" : "Whole rupees"} error={e("price")}>
          <Input id={fid(`${k}.price`)} value={String(s.price ?? "")} inputMode="numeric" placeholder="400"
            onChange={(v) => onChange({ price: digits(v, 7), sample: false })} error={e("price")} help={s.sample ? "Sample price: check it" : "Whole rupees"} />
        </Field>
        <Field id={fid(`${k}.audience`)} label="For" error={e("audience")}>
          <Select id={fid(`${k}.audience`)} value={s.audience} onChange={(v) => onChange({ audience: v })} placeholder="Choose…" options={AUDIENCES} error={e("audience")} />
        </Field>
      </div>
      <Field id={fid(`${k}.category`)} label="Category (optional)" help="Groups your menu, for example Haircuts or Combos." error={e("category")}>
        <Input id={fid(`${k}.category`)} value={s.category} onChange={(v) => onChange({ category: v })} maxLength={SERVICE_LIMITS.categoryMax}
          list="menu-categories" placeholder="For example: Haircuts" error={e("category")} help="Groups your menu, for example Haircuts or Combos." />
      </Field>
      <Field id={fid(`${k}.description`)} label="Short description (optional)" error={e("description")}>
        <TextArea id={fid(`${k}.description`)} value={s.description} onChange={(v) => onChange({ description: v })} rows={2}
          maxLength={SERVICE_LIMITS.descriptionMax} placeholder="One line the desk sees." error={e("description")} />
      </Field>
      {branches.length > 1 && (
        <Field id={fid(`${k}.where`)} label="Offered at" error={e("where")}>
          <Select id={fid(`${k}.where`)} value={s.where} onChange={(v) => onChange({ where: v })} error={e("where")}
            options={[{ value: "", label: "Every branch" }, ...branches.map((b) => ({ value: b.key, label: `Only ${b.name.trim() || "unnamed branch"}` }))]} />
        </Field>
      )}
      <Switch id={fid(`${k}.whatsapp`)} label="Bookable on WhatsApp" help="Off means only the front desk books it." checked={s.whatsapp} onChange={(v) => onChange({ whatsapp: v })} />
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn btn-ghost btn-sm focus-ring -ml-2 text-error" onClick={onRemove}><Trash2 size={15} aria-hidden="true" />Remove</button>
        <button type="button" className="btn btn-secondary btn-sm focus-ring" onClick={onDone}>Done</button>
      </div>
    </div>
  );
}

function ServiceRow({ s, open, onToggle, errors, ...rest }) {
  const k = `service.${s.key}`;
  const bad = Object.keys(errors).some((x) => x.startsWith(`${k}.`));
  const facts = [s.minutes !== "" && s.minutes != null ? `${s.minutes} min` : null,
    s.price !== "" && s.price != null ? rupees(s.price) : null,
    AUDIENCES.find((a) => a.value === s.audience)?.label].filter(Boolean).join(" · ");
  return (
    <li className={`rounded-xl ${bad ? "bg-error-soft/80" : open ? "bg-white/70" : ""}`}>
      <button type="button" aria-expanded={open ? "true" : "false"} onClick={onToggle}
        className="focus-ring flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/60">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{s.name.trim() || "New service"}</span>
          <span className="t-help block truncate">{facts || "Name, time and price"}{s.whatsapp ? "" : " · desk only"}</span>
        </span>
        {s.sample && <span className="shrink-0 rounded-full bg-sand px-2 py-0.5 text-[12px] font-medium text-bronze">sample price</span>}
        {bad && !open && <span className="shrink-0 rounded-full bg-error-soft px-2 py-0.5 text-[12px] font-medium text-error">Needs a look</span>}
        <ChevronDown size={16} className={`shrink-0 text-brown transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && <ServiceEditor s={s} errors={errors} onDone={onToggle} {...rest} />}
    </li>
  );
}

export default function MenuForm() {
  const menu = useFlow((s) => s.draft.menu);
  const choice = useFlow((s) => s.draft.menuChoice);
  const branches = useFlow((s) => s.draft.business.branches);
  const branchKeys = useMemo(() => branches.map((b) => b.key), [branches]);
  const groups = useMemo(() => groupByCategory(menu), [menu]);
  const [openCat, setOpenCat] = useState(groups[0]?.category ?? null);
  const [editKey, setEditKey] = useState(null);
  const [confirmCat, setConfirmCat] = useState(null);
  const [tried, setTried] = useState(false);
  const [warned, setWarned] = useState(false);
  const errors = useMemo(() => (tried ? checkMenu(menu, branchKeys).errors : {}), [menu, tried, branchKeys]);

  const set = (fn) => flow.updateDraft((d) => ({ ...d, menu: fn(d.menu) }));
  const setService = (key, patch) => set((m) => m.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const startSample = () => {
    flow.updateDraft((d) => ({ ...d, menuChoice: "sample", menu: SAMPLE_MENU.map((x, i) => ({ ...emptyService(`m${i + 1}`), ...x, buffer: 0, sample: true })) }));
    setOpenCat(CATEGORY_ORDER[0]);
  };
  const addService = (category = "") => {
    const key = flow.newKey("m");
    flow.updateDraft((d) => ({ ...d, menuChoice: d.menuChoice ?? "empty", menu: [...d.menu, emptyService(key, category === NO_CATEGORY ? "" : category)] }));
    setOpenCat(category || NO_CATEGORY);
    setEditKey(key);
    focusField(`service.${key}.name`);
  };
  const reveal = (path) => {
    if (path.startsWith("service.")) {
      const key = path.split(".")[1];
      const s = menu.find((x) => x.key === key);
      if (s) { setOpenCat(catOf(s)); setEditKey(key); }
    }
    focusField(path);
  };
  const samples = samplePricesLeft(menu);
  const onContinue = () => {
    const c = checkMenu(menu, branchKeys);
    setTried(true);
    if (!c.ok) return reveal(Object.keys(c.errors)[0]);
    if (samples && !warned) { setWarned(true); return undefined; }
    return flow.next();
  };
  const warning = warned && samples > 0;
  const categories = [...new Set([...CATEGORY_ORDER, ...menu.map((s) => s.category?.trim()).filter(Boolean)])];

  return (
    <GlassPanel index={3} errors={tried ? errors : null} onPickError={reveal}
      notice={warning ? `${samples} ${samples === 1 ? "service still shows its" : "services still show their"} sample price. Check them now, or continue and change them later on the Services page.` : null}
      footer={<PanelFooter onBack={() => flow.back()} onContinue={onContinue} continueLabel={warning ? "Continue anyway" : "Continue"} />}>
      {!menu.length && choice !== "empty" ? (
        <ChoiceCards onSample={startSample} onEmpty={() => addService("")} />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="t-help">{menu.length} {menu.length === 1 ? "service" : "services"} · {groups.length} {groups.length === 1 ? "category" : "categories"}</p>
            <button id={fid("menu")} type="button" className="btn btn-secondary btn-sm focus-ring" onClick={() => addService(openCat && openCat !== NO_CATEGORY ? openCat : "")}>
              <Plus size={16} aria-hidden="true" />Add a service
            </button>
          </div>
          {errors.menu && <p className="text-[13px] text-error">{errors.menu}</p>}
          <datalist id="menu-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          <div>
            {groups.map((g) => {
              const isOpen = openCat === g.category;
              const attention = g.services.some((s) => Object.keys(errors).some((x) => x.startsWith(`service.${s.key}.`)));
              return (
                <div key={g.category} className="border-t hairline first:border-t-0">
                  <h2 className="m-0">
                    <button type="button" aria-expanded={isOpen ? "true" : "false"} onClick={() => setOpenCat(isOpen ? null : g.category)}
                      className="focus-ring flex w-full items-center gap-3 rounded-xl py-3.5 text-left">
                      <span className="t-section flex-1">{g.category} <span className="font-normal text-brown">· {g.services.length}</span></span>
                      {attention && <span className="rounded-full bg-error-soft px-2.5 py-0.5 text-[12px] font-medium text-error">Needs a look</span>}
                      <ChevronDown size={18} className={`shrink-0 text-brown transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                    </button>
                  </h2>
                  {isOpen && (
                    <div className="pb-4">
                      <ul className="space-y-1">
                        {g.services.map((s) => (
                          <ServiceRow key={s.key} s={s} errors={errors} branches={branches} open={editKey === s.key}
                            onToggle={() => setEditKey(editKey === s.key ? null : s.key)}
                            onChange={(patch) => setService(s.key, patch)} onRemove={() => set((m) => m.filter((x) => x.key !== s.key))} />
                        ))}
                      </ul>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <button type="button" className="btn btn-ghost btn-sm focus-ring -ml-2" onClick={() => addService(g.category)}>
                          <Plus size={15} aria-hidden="true" />Add to {g.category}
                        </button>
                        {confirmCat === g.category ? (
                          <span className="flex flex-wrap items-center gap-2 text-[14px]">
                            Remove all {g.services.length} in {g.category}?
                            <button type="button" className="btn btn-secondary btn-sm focus-ring text-error"
                              onClick={() => { set((m) => m.filter((s) => catOf(s) !== g.category)); setConfirmCat(null); }}>Remove</button>
                            <button type="button" className="btn btn-ghost btn-sm focus-ring" onClick={() => setConfirmCat(null)}>Keep</button>
                          </span>
                        ) : (
                          <button type="button" className="btn btn-ghost btn-sm focus-ring" onClick={() => setConfirmCat(g.category)}>
                            <Trash2 size={15} aria-hidden="true" />Remove this category
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </GlassPanel>
  );
}
