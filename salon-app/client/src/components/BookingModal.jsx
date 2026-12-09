import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Search, UserPlus, Zap } from "lucide-react";
import { useStore } from "../store.jsx";
import { checkBooking, ERRORS, findSlots, hoursOn, offeredAt, stylistsAt } from "../lib/rules.js";
import { fmtDate, fmtPhone, stamp, toHHMM, toMin, rupees } from "../lib/time.js";
import { Avatar, Button, ErrorNote, Field, inputCls, Modal } from "./ui.jsx";
import Select from "./Select.jsx";
import GenderSwitch from "./GenderSwitch.jsx";
import { servicesForGender } from "../lib/setup.js";
import PhoneInput,{ tenDigits } from "./PhoneInput.jsx";
import { useCustomerLookup } from "./useCustomerLookup.js";

// W7 Appointment creation (front desk). The same rules as the WhatsApp door (PRD §9.2).
export default function BookingModal({ initial, onClose }) {
  const { db, user, api, branchId, now, t, tBoth, nowStamp } = useStore();
  const branch = initial?.branch ?? branchId;
  const allServices = db.services.filter((s) => s.org === user.org && s.active && offeredAt(db, s, branch));   // BM-2: this branch's list
  // Men / Women switch: starts from the given service's list (e.g. book again), else the customer's saved choice, else All.
  // It only filters the list.
  const startCustomer = db.customers.find((c) => c.id === initial?.customer);
  const startService = allServices.find((s) => s.id === initial?.service);
  const listFor = (g) => (g === "all" ? allServices : servicesForGender(allServices, g));
  const [gender, setGenderState] = useState(
    startService && startService.audience !== "all" ? startService.audience : startCustomer?.gender ?? "all");
  const services = listFor(gender);
  // switching the list: when the chosen service is not in the new list, take its first one in the same step
  const setGender = (g) => {
    setGenderState(g);
    const list = listFor(g);
    setForm((f) => (list.some((s) => s.id === f.service) ? f : { ...f, service: list[0]?.id ?? "" }));
  };
  const [form, setForm] = useState({
    service: initial?.service ?? services[0]?.id ?? "",
    stylist: initial?.stylist ?? stylistsAt(db, branch)[0] ?? "",
    date: initial?.date ?? now.date,
    start: initial?.start ?? "",
    customer: initial?.customer ?? "",
  });
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newGender, setNewGender] = useState("");   // Man / Woman / Other, required for a new customer (2026-12-09)
  const [adding, setAdding] = useState(false);
  const [result, setResult] = useState(null);
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target ? e.target.value : e })); setResult(null); };

  const customers = db.customers.filter((c) => c.org === user.org && !c.removed);   // 021: a removed customer can't be booked
  const chosen = customers.find((c) => c.id === form.customer);
  // picking a customer with a saved choice switches the list to it (the receptionist can still change it)
  // (not on opening: the starting list already follows the customer, and a given service, e.g. "book again", is kept)
  const firstPick = useRef(true);
  useEffect(() => {
    if (firstPick.current) { firstPick.current = false; return; }
    if (chosen?.gender) setGender(chosen.gender);
  }, [chosen?.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const q = query.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, "");
  const matches = q
    ? customers.filter((c) => c.name.toLowerCase().includes(q) || (qDigits.length >= 3 && (c.phone ?? "").includes(qDigits)))
    : customers;
  // A full phone number that isn't in our list: ask the server (F1). Found → pick that customer.
  const look = useCustomerLookup(query, customers, (c) => {
    setForm((f) => ({ ...f, customer: c.id }));
    setQuery("");
    setResult(null);
    api.notify(`Found ${c.name}`);
  });

  const hours = hoursOn(db, branch, form.date);
  const times = useMemo(() => {
    if (!hours) return [];
    const out = [];
    for (let m = toMin(hours.open); m < toMin(hours.close); m += 15) out.push(toHHMM(m));
    return out;
  }, [hours]);

  const req = { org: user.org, branch, door: "desk", ...form };
  const live = form.start && form.stylist ? checkBooking(db, user, req) : null;
  const slots = findSlots(db, user, { org: user.org, branches: [branch], service: form.service, customer: form.customer || undefined, fromDate: form.date, days: 7, limit: 8 });
  const svc = services.find((s) => s.id === form.service);
  // "Suggest a slot for me": fills stylist, date and time from the earliest free slot; pressing again moves to the next one.
  const suggesting = slots.findIndex((s) => s.date === form.date && s.start === form.start && s.stylist === form.stylist);
  const suggest = () => {
    if (!slots.length) return;
    const s = slots[suggesting >= 0 ? (suggesting + 1) % slots.length : 0];
    setForm((f) => ({ ...f, date: s.date, start: s.start, stylist: s.stylist }));
    setResult(null);
  };

  const [busy, setBusy] = useState(false);
  const addNew = async () => {
    if (busy) return;
    setBusy(true);
    const r = await api.addCustomer({ name: newName, phone: newPhone, branch, gender: newGender, via: `Front desk (${db.branches.find((b) => b.id === branch).name})` });
    setBusy(false);
    if (!r.ok) return setResult(r);
    setForm((f) => ({ ...f, customer: r.customer.id }));
    setQuery("");
    setAdding(false);
    setNewName("");
    setNewPhone("");
    setGender(newGender);   // the service list follows the new customer's answer
    setNewGender("");
    api.notify(`${r.customer.name} added`);
  };

  // Book stays disabled until these are chosen; the footer says what is still missing.
  const missing = [!form.customer && "a customer", !form.service && "a service", !form.start && "a start time"].filter(Boolean);
  const missingText = missing.length ? `Choose ${missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}` : missing[0]} to book.` : "";

  const submit = async () => {
    if (busy) return;
    if (!form.customer) return setResult({ ok: false, code: "VALIDATION_FAILED", message: "Choose a customer first." });
    if (!form.start) return setResult({ ok: false, code: "VALIDATION_FAILED", message: "Choose a start time." });
    setBusy(true);
    const r = await api.book(req);
    setBusy(false);
    if (!r.ok) return setResult(r);
    api.notify(`Booked ${chosen.name} · ${fmtDate(form.date)} ${t(form.start)}`);
    onClose();
  };

  return (
    <Modal
      size="xl"
      title="New booking"
      subtitle={`${db.branches.find((b) => b.id === branch).name} branch · front desk`}
      onClose={onClose}
      footer={
        <>
          {/* phones: the hint on its own line above Close and Book; wider screens: on the left of them */}
          {missingText && <p id="booking-missing" className="basis-full self-center text-xs text-muted sm:mr-auto sm:basis-auto">{missingText}</p>}
          <Button variant="soft" onClick={onClose}>Close</Button>
          <Button onClick={submit} icon={CheckCircle2} disabled={busy || missing.length > 0} aria-describedby={missingText ? "booking-missing" : undefined}>{busy ? "Booking…" : "Book"}</Button>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-3">
          <Field label="Customer">
            {chosen ? (
              <div className="flex items-center gap-3 rounded-2xl bg-panel px-3 py-3">
                <Avatar name={chosen.name} size="sm" />
                <div className="flex-1">
                  <div className="text-sm font-medium">{chosen.name}</div>
                  <div className="label">{fmtPhone(chosen.phone)}</div>
                </div>
                <button className="focus-ring touch-hit rounded py-1.5 text-xs text-link hover:underline" onClick={() => setForm((f) => ({ ...f, customer: "" }))}>Change</button>
              </div>
            ) : (
              <div className="rounded-2xl bg-panel p-2">
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-3 text-muted" />
                  <input autoFocus value={query} onChange={(e) => { setQuery(e.target.value); setResult(null); }} placeholder="Name or phone (e.g. 90000 00002)" className={`${inputCls} bg-white pl-9`} />
                </div>
                {/* phones: no inner scroller (the sheet itself scrolls, one scroll); wider screens: a 144px list */}
                <div className="scroll-thin mt-2 space-y-1 md:max-h-36 md:overflow-y-auto">
                  {matches.map((c) => (
                    <button key={c.id} onClick={() => setForm((f) => ({ ...f, customer: c.id }))} className="flex w-full items-center gap-2 rounded-xl px-2 py-2.5 text-left text-sm hover:bg-white md:py-2">
                      <Avatar name={c.name} size="xs" /> {c.name} <span className="ml-auto text-xs text-muted">{fmtPhone(c.phone)}</span>
                    </button>
                  ))}
                  {!matches.length && !adding && !look && <div className="px-2 py-2 text-xs text-muted">No customer found.</div>}
                  {look?.status === "loading" && <div className="px-2 py-2 text-xs text-muted">Looking up this number…</div>}
                  {look?.status === "not_found" && !adding && <div className="px-2 py-2 text-xs text-muted">No customer has this number yet. Add them below.</div>}
                </div>
                {look?.status === "error" && <ErrorNote result={look.result} />}
                {adding ? (
                  <div className="mt-2 space-y-2 rounded-xl bg-white p-3">
                    <div className="flex items-center gap-2 text-xs font-medium"><UserPlus size={14} /> New customer</div>
                    <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Name" className={inputCls} />
                    <PhoneInput value={newPhone} onChange={(v) => { setNewPhone(v); setResult(null); }} />
                    <GenderSwitch person size="sm" value={newGender} onChange={(g) => { setNewGender(g); setResult(null); }} label="New customer's gender (required)" />
                    <div className="flex justify-end gap-2">
                      <Button variant="soft" onClick={() => setAdding(false)}>Back</Button>
                      <Button variant="accent" onClick={addNew} disabled={busy || !newName.trim() || newPhone.length !== 10 || !newGender}>Add customer</Button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => { setAdding(true); setNewPhone(tenDigits(qDigits)); if (!qDigits) setNewName(query.trim()); }}
                    className="mt-1 flex min-h-11 w-full items-center gap-2 rounded-xl px-2 py-2 text-left text-xs font-medium text-accent hover:bg-white md:min-h-0"
                  >
                    <UserPlus size={14} /> Add a new customer
                  </button>
                )}
              </div>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-x-3 gap-y-3">
            <div className="col-span-2">
              <span className="label mb-1 block font-medium">Services for</span>
              <GenderSwitch value={gender} onChange={(g) => { setGender(g); setResult(null); }} />
            </div>
            {/* Service and start time take the whole row, so "Beard trim · 20 min" is never cut off */}
            <div className="col-span-2">
              <Field label="Service">
                <Select value={form.service} onChange={set("service")} options={services.map((s) => ({ value: s.id, label: `${s.name} · ${s.minutes} min` }))} />
              </Field>
            </div>
            <Field label="Stylist">
              <Select value={form.stylist} onChange={set("stylist")} options={stylistsAt(db, branch)} />
            </Field>
            <Field label="Date">
              <input type="date" value={form.date} min={now.date} onChange={set("date")} className={inputCls} />
            </Field>
            <div className="col-span-2">
              <Field label="Start time" hint={hours ? `Branch open ${t(hours.open)}–${t(hours.close)} · past times are greyed out` : "Branch closed that day"}>
                <Select value={form.start} onChange={set("start")} disabled={!hours} placeholder="Choose…"
                  options={times.map((x) => ({ value: x, label: tBoth(x), disabled: stamp(form.date, x) < nowStamp }))} />
              </Field>
            </div>
          </div>
          {svc && <div className="text-xs text-muted">{svc.name}: {svc.minutes} minutes · {rupees(svc.price)} (price shown to desk staff only)</div>}
          {live && (live.ok ? (
            <div className="flex items-center gap-2 rounded-2xl bg-success-soft px-4 py-3 text-sm text-success"><CheckCircle2 size={16} /> {form.stylist} is free at {t(form.start)}.</div>
          ) : (
            <ErrorNote result={{ code: live.code, message: ERRORS[live.code]?.staff }} />
          ))}
          {result?.code !== live?.code && <ErrorNote result={result} />}
        </div>

        {/* Slot helpers fill the whole right column, so the window has no empty corner */}
        <div className="flex flex-col rounded-2xl bg-panel p-4">
          <div className="mb-1 flex items-center gap-2 text-sm font-medium"><Zap size={16} className="text-accent" /> Next free times</div>
          <p className="mb-3 text-xs text-muted">Earliest free times at this branch. Tap one to fill the form, or let us pick.</p>
          <Button
            variant="outline"
            icon={Zap}
            className="mb-3 w-full"
            disabled={!slots.length}
            onClick={suggest}
            title="Fills in the stylist, date and time of the earliest free slot for this service"
          >
            {suggesting >= 0 ? "Suggest another slot" : "Suggest a slot for me"}
          </Button>
          <div className="space-y-2">
            {slots.map((s) => (
              <button
                key={`${s.date}${s.start}${s.stylist}`}
                onClick={() => { setForm((f) => ({ ...f, date: s.date, start: s.start, stylist: s.stylist })); setResult(null); }}
                className={`pill focus-ring w-full justify-between !gap-3 !h-11 !pl-3 !pr-1 text-left text-xs transition md:!h-8 ${s.date === form.date && s.start === form.start && s.stylist === form.stylist ? "bg-ink text-white shadow-btn" : "pill-booked hover:opacity-90"}`}
              >
                <span>{fmtDate(s.date)} · {t(s.start)} · {s.stylist}</span>
                <span className="pill-badge !h-5 !min-w-5 !text-xs">{svc?.minutes}</span>
              </button>
            ))}
            {!slots.length && <div className="text-xs text-muted">No free time in the next 7 days at this branch.</div>}
          </div>
        </div>
      </div>
    </Modal>
  );
}
