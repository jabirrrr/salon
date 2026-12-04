import { useState } from "react";
import { useCustomerLookup } from "../components/useCustomerLookup.js";
import { CalendarPlus, Search, UserPlus, StickyNote, Camera } from "lucide-react";
import Shell from "../components/Shell.jsx";
import MiniTable from "../components/MiniTable.jsx";
import BookingModal from "../components/BookingModal.jsx";
import AppointmentPanel from "../components/AppointmentPanel.jsx";
import PhoneInput from "../components/PhoneInput.jsx";
import GenderSwitch from "../components/GenderSwitch.jsx";
import { useStore } from "../store.jsx";
import { isLate } from "../lib/rules.js";
import { fmtPhone, stamp } from "../lib/time.js";
import { Avatar, Button, DemoTag, Empty, ErrorNote, Field, inputCls, Modal, Stat, Tabs } from "../components/ui.jsx";

// Customers are shared across the salon's branches (D7). Only name, phone, style notes and the optional
// Men / Women choice (which services are listed first) are kept (PRD §13, migration 011).
export default function Customers() {
  const { db, user, myBranches, branchId, api } = useStore();
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [booking, setBooking] = useState(null);
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const mine = myBranches.map((b) => b.id);
  const qd = q.replace(/\D/g, "");

  const mineCustomers = db.customers.filter((c) => c.org === user.org);
  const list = mineCustomers
    .filter((c) => tab === "all" || c.note)
    .filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()) || (qd.length >= 3 && (c.phone ?? "").includes(qd)));
  // F1: branch staff only get customers with a booking at their branches. A full phone number that
  // isn't listed is looked up on the server; a found customer then appears in the list below.
  const look = useCustomerLookup(q, mineCustomers);
  const isOwner = user.role === "owner";

  return (
    <Shell
      title="Customers"
      subtitle={isOwner ? "Shared by every branch of the salon · fictional people only" : "Customers with bookings at your branches · find others by their full phone number"}
      actions={<Button variant="accent" icon={UserPlus} onClick={() => setAdding(true)}>Add customer</Button>}
    >
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[{ value: "all", label: "All customers" }, { value: "notes", label: "With style notes" }]} />
        <span className="text-sm text-muted" aria-live="polite"><span className="font-medium text-ink">{list.length}</span> customer{list.length === 1 ? "" : "s"}</span>
        <label className="relative w-full sm:ml-auto sm:w-64">
          <span className="sr-only">Search name or phone</span>
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or phone" className="focus-ring h-11 w-full rounded-full border border-line bg-white pl-9 pr-4 text-sm outline-none md:h-10" />
        </label>
      </div>

      {look?.status === "loading" && <div className="mb-4 text-sm text-muted">Looking up this number…</div>}
      {look?.status === "error" && <div className="mb-4"><ErrorNote result={look.result} /></div>}
      {look?.status === "not_found" && (
        <Empty icon={UserPlus} title="No customer has this number.">
          <button className="text-link hover:underline" onClick={() => setAdding(true)}>Add them as a new customer</button>
        </Empty>
      )}
      {!list.length && !look && (
        <Empty title={q ? "No customers match." : "No customers yet."}>
          {isOwner ? "Search by name, or by at least three digits of the phone number." : "Type a customer's full 10-digit phone number to find them, even if they haven't booked at your branch yet."}
        </Empty>
      )}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((c) => {
          const rows = db.appointments.filter((x) => x.customer === c.id && mine.includes(x.branch)).sort((a, b) => stamp(b.date, b.start) - stamp(a.date, a.start));
          const done = rows.filter((x) => x.state === "completed").length;
          const noShow = rows.filter((x) => x.state === "no_show").length;
          const late = rows.filter((x) => isLate(db, x)).length;
          return (
            <article key={c.id} className="rise card relative p-5">
              <div className="flex gap-4">
                <Avatar name={c.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-lg font-medium leading-tight">{c.name}<DemoTag show={c.demo} /></div>
                  <div className="text-sm text-muted">{fmtPhone(c.phone)}</div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-panel px-2 py-0.5">{c.createdVia}</span>
                    {c.photoConsent && <span className="flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-success"><Camera size={11} /> Photo consent</span>}
                  </div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <span className="label font-medium">Services for</span>
                {/* nothing saved yet shows as "All" (every service is listed); nothing is saved until a tap changes it */}
                <GenderSwitch size="sm" label={`Services for ${c.name}`} value={c.gender || "all"} onChange={async (g) => {
                  if (g === (c.gender || "all")) return;
                  const r = await api.setCustomerGender(c, g);
                  api.notify(r.ok ? `${c.name}: ${{ men: "men's", women: "women's", all: "all" }[g]} services first` : r.message ?? "Couldn't save that. Try again.", r.ok ? "ok" : "error");
                }} />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <Stat label="Completed" value={done} />
                <Stat label="No-shows" value={noShow} />
                <Stat label="Late cancels" value={late} />
              </div>
              <div className="mt-3 flex items-start gap-2 rounded-2xl border border-line px-3 py-2 text-xs">
                <StickyNote size={14} className="mt-0.5 shrink-0 text-muted" />
                {c.note ? <span>{c.note.text} <span className="text-muted">· {c.note.by}</span></span> : <span className="text-muted">New client — no style note yet</span>}
              </div>
              <Button variant="accent" icon={CalendarPlus} className="mt-3 w-full justify-center" aria-label={`Book an appointment for ${c.name}`} onClick={() => setBooking({ customer: c.id })}>
                Book an appointment
              </Button>
              <div className="mt-4">
                <MiniTable title="Bookings" rows={rows} first={(x) => db.services.find((s) => s.id === x.service).name} onOpen={setOpen} empty="No bookings at your branches." />
              </div>
            </article>
          );
        })}
      </div>

      {adding && <AddCustomer onClose={() => setAdding(false)} branchId={branchId} branchName={db.branches.find((b) => b.id === branchId)?.name ?? "front desk"} api={api} initialPhone={look?.status === "not_found" ? look.digits : ""} />}
      {booking && <BookingModal initial={booking} onClose={() => setBooking(null)} />}
      {open && <AppointmentPanel key={open} apptId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </Shell>
  );
}

function AddCustomer({ onClose, branchName, branchId, api, initialPhone = "" }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState(initialPhone);
  const [gender, setGender] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    const r = await api.addCustomer({ name, phone, gender: gender || undefined, branch: branchId, via: `Front desk (${branchName})` });
    setBusy(false);
    setResult(r);
    if (r.ok) {
      api.notify(`${r.customer.name} added`);
      onClose();
    }
  };
  return (
    <Modal
      title="Add customer"
      subtitle="Only a name, a phone number and, if you choose, Men or Women are stored."
      onClose={onClose}
      footer={<><Button variant="soft" onClick={onClose}>Close</Button><Button onClick={save} disabled={busy || !name.trim() || phone.length !== 10}>Save</Button></>}
    >
      <div className="space-y-3">
        <Field label="Name"><input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={inputCls} /></Field>
        <div>
          <span className="label mb-1 block font-medium">Phone</span>
          <PhoneInput value={phone} onChange={(v) => { setPhone(v); setResult(null); }} />
        </div>
        <div>
          <span className="label mb-1 block font-medium">Services for <span className="font-normal text-muted">(optional)</span></span>
          <GenderSwitch value={gender} onChange={setGender} withAll={false} label="Services for (optional)" />
        </div>
        <ErrorNote result={result} />
        {result?.existing && <div className="text-xs text-muted">This number belongs to {result.existing.name}. Search for them on this page instead.</div>}
      </div>
    </Modal>
  );
}
