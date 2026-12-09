import { useState } from "react";
import { useCustomerLookup } from "../components/useCustomerLookup.js";
import { CalendarPlus, Search, UserPlus, StickyNote, Camera, UserX } from "lucide-react";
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
  const [removing, setRemoving] = useState(null);   // 021: the customer being removed
  const mine = myBranches.map((b) => b.id);
  const qd = q.replace(/\D/g, "");

  const mineCustomers = db.customers.filter((c) => c.org === user.org && !c.removed);   // 021: removed = details erased, not listed
  const list = mineCustomers
    .filter((c) => tab === "all" || c.note)
    .filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()) || (qd.length >= 3 && (c.phone ?? "").includes(qd)));
  // F1: branch staff only get customers with a booking at their branches. A full phone number that
  // isn't listed is looked up on the server; a found customer then appears in the list below.
  const look = useCustomerLookup(q, mineCustomers);
  const isOwner = user.role === "owner";
  const canRemove = ["owner", "gm", "manager"].includes(user.role);   // 021: never reception or stylists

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
              {/* Men / Women / All is asked only on WhatsApp (once) and in Add customer, not on the card (developer 2026-12-09) */}
              <div className="mt-4 grid grid-cols-3 gap-3">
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
              {canRemove && (
                <div className="mt-3 border-t border-line pt-3 text-right">
                  <Button variant="ghost" size="sm" icon={UserX} className="text-danger" aria-label={`Remove ${c.name}'s details`} onClick={() => setRemoving(c)}>
                    Remove customer
                  </Button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {adding && <AddCustomer onClose={() => setAdding(false)} branchId={branchId} branchName={db.branches.find((b) => b.id === branchId)?.name ?? "front desk"} api={api} initialPhone={look?.status === "not_found" ? look.digits : ""} />}
      {removing && <RemoveCustomer customer={removing} api={api} onClose={() => setRemoving(null)}
        openBookings={db.appointments.filter((x) => x.customer === removing.id && x.state === "booked").length} />}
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
    const r = await api.addCustomer({ name, phone, gender, branch: branchId, via: `Front desk (${branchName})` });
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
      subtitle="Only a name, a phone number and Man / Woman / Other are stored. It decides which services are shown."
      onClose={onClose}
      footer={<><Button variant="soft" onClick={onClose}>Close</Button><Button onClick={save} disabled={busy || !name.trim() || phone.length !== 10 || !gender}>Save</Button></>}
    >
      <div className="space-y-3">
        <Field label="Name"><input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={inputCls} /></Field>
        <div>
          <span className="label mb-1 block font-medium">Phone</span>
          <PhoneInput value={phone} onChange={(v) => { setPhone(v); setResult(null); }} />
        </div>
        <div>
          <span className="label mb-1 block font-medium">Gender <span className="text-danger" aria-hidden="true">*</span></span>
          <GenderSwitch person value={gender} onChange={(g) => { setGender(g); setResult(null); }} label="Gender (required)" />
        </div>
        <ErrorNote result={result} />
        {result?.existing && <div className="text-xs text-muted">This number belongs to {result.existing.name}. Search for them on this page instead.</div>}
      </div>
    </Modal>
  );
}

// 021: erase a customer's personal details when they ask (the privacy note promises it). Past visits and payments
// stay for the salon's counts, without the name or number. Can't be undone, so it asks for a reason and says what goes.
function RemoveCustomer({ customer, api, onClose, openBookings }) {
  const [reason, setReason] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const ok = reason.trim().length >= 3;
  const remove = async () => {
    if (busy || !ok) return;
    setBusy(true);
    const r = await api.removeCustomer(customer.id, reason.trim());
    setBusy(false);
    setResult(r);
    if (r.ok) {
      api.notify(`${customer.name}'s details were removed`);
      onClose();
    }
  };
  return (
    <Modal
      title={`Remove ${customer.name}?`}
      subtitle="Use this when a customer asks the salon to delete their details. It can't be undone."
      onClose={onClose}
      footer={<><Button variant="soft" onClick={onClose}>Keep customer</Button>
        <Button variant="destructive" icon={UserX} onClick={remove} loading={busy} disabled={busy || !ok || openBookings > 0}>Remove customer</Button></>}
    >
      <div className="space-y-3 text-sm">
        {openBookings > 0 && (
          <div role="alert" className="rounded-lg border border-[#fecaca] bg-danger-soft px-4 py-3 text-danger">
            {customer.name} still has {openBookings === 1 ? "an open booking" : `${openBookings} open bookings`}. Cancel {openBookings === 1 ? "it" : "them"}, or mark {openBookings === 1 ? "it" : "them"} completed or no-show, first.
          </div>
        )}
        <div>
          <div className="font-medium">Erased for good</div>
          <ul className="mt-1 list-disc pl-5 text-muted">
            <li>Name and phone number</li>
            <li>Their WhatsApp chat with the salon</li>
            <li>Style notes, style photos and photo consent</li>
            <li>Comments they wrote with a rating</li>
          </ul>
        </div>
        <div>
          <div className="font-medium">Kept, without their name</div>
          <ul className="mt-1 list-disc pl-5 text-muted">
            <li>Past visits and payments, so the salon's numbers stay right. They show as "Removed customer".</li>
          </ul>
        </div>
        <Field label="Reason (for the salon's record)">
          <input autoFocus value={reason} onChange={(e) => { setReason(e.target.value); setResult(null); }} maxLength={200}
            placeholder="For example: customer asked at the desk" className={inputCls} />
        </Field>
        <ErrorNote result={result} />
      </div>
    </Modal>
  );
}
