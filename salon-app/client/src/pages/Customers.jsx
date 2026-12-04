import { useState } from "react";
import { useCustomerLookup } from "../components/useCustomerLookup.js";
import { CalendarPlus, Search, UserPlus, StickyNote, Camera, ChevronDown } from "lucide-react";
import Shell from "../components/Shell.jsx";
import MiniTable from "../components/MiniTable.jsx";
import BookingModal from "../components/BookingModal.jsx";
import AppointmentPanel from "../components/AppointmentPanel.jsx";
import PhoneInput from "../components/PhoneInput.jsx";
import GenderSwitch from "../components/GenderSwitch.jsx";
import { useStore } from "../store.jsx";
import { isLate } from "../lib/rules.js";
import { fmtPhone, stamp } from "../lib/time.js";
import { Avatar, Button, DemoTag, Empty, ErrorNote, Field, inputCls, Modal, Tabs } from "../components/ui.jsx";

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
        <label className="relative w-full sm:ml-auto sm:w-72">
          <span className="sr-only">Search name or phone</span>
          <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or phone" className={`${inputCls} rounded-full pl-10 pr-4`} />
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
      {list.length > 0 && (
        <section className="card overflow-hidden" role="table" aria-label="Customers" aria-rowcount={list.length + 1}>
          {/* Column headings (wide screens); each row also says what its numbers are */}
          <div role="row" className={`hidden gap-4 border-b border-line bg-panel px-5 py-2.5 text-xs font-medium text-muted xl:grid ${ROW_COLS}`}>
            <span role="columnheader">Customer</span><span role="columnheader">Visits</span><span role="columnheader">Style note</span><span role="columnheader" className="text-right">Actions</span>
          </div>
          <ul role="rowgroup" className="divide-y divide-line">
            {list.map((c) => (
              <CustomerRow key={c.id} c={c} mine={mine} onBook={() => setBooking({ customer: c.id })} onOpen={setOpen} />
            ))}
          </ul>
        </section>
      )}

      {adding && <AddCustomer onClose={() => setAdding(false)} branchId={branchId} branchName={db.branches.find((b) => b.id === branchId)?.name ?? "front desk"} api={api} initialPhone={look?.status === "not_found" ? look.digits : ""} />}
      {booking && <BookingModal initial={booking} onClose={() => setBooking(null)} />}
      {open && <AppointmentPanel key={open} apptId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </Shell>
  );
}

// One grid for the heading and every row, so the columns line up on tablet and desktop.
const ROW_COLS = "xl:grid-cols-[minmax(0,1.3fr)_15.5rem_minmax(0,1.4fr)_13rem]";

// A customer: compact card on phones, a table-style row on wider screens. "Bookings" opens their bookings at the
// user's branches and the Men / Women switch right under the row.
function CustomerRow({ c, mine, onBook, onOpen }) {
  const { db, api } = useStore();
  const [more, setMore] = useState(false);
  const rows = db.appointments.filter((x) => x.customer === c.id && mine.includes(x.branch)).sort((a, b) => stamp(b.date, b.start) - stamp(a.date, a.start));
  const done = rows.filter((x) => x.state === "completed").length;
  const noShow = rows.filter((x) => x.state === "no_show").length;
  const late = rows.filter((x) => isLate(db, x)).length;
  const panel = `bookings-${c.id}`;
  return (
    <li role="none">
      <article role="row" className={`grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center md:px-5 xl:gap-4 xl:py-3.5 ${ROW_COLS} ${more ? "bg-panel/60" : ""}`}>
        <div role="cell" className="flex min-w-0 items-center gap-3">
          <Avatar name={c.name} size="md" />
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2 font-semibold leading-tight"><span className="truncate">{c.name}</span><DemoTag show={c.demo} /></div>
            <div className="text-[13px] tabular-nums text-muted">{fmtPhone(c.phone)}</div>
            <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              <span className="truncate">{c.createdVia}</span>
              {c.photoConsent && <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-success"><Camera size={11} aria-hidden="true" /> Photo consent</span>}
            </div>
          </div>
        </div>
        <dl role="cell" className="grid grid-cols-3 gap-2 whitespace-nowrap rounded-xl bg-panel px-3 py-2 text-xs xl:bg-transparent xl:p-0">
          <div><dt className="text-muted">Completed</dt><dd className="text-sm font-semibold">{done}</dd></div>
          <div><dt className="text-muted">No-shows</dt><dd className="text-sm font-semibold">{noShow}</dd></div>
          <div><dt className="text-muted">Late cancels</dt><dd className="text-sm font-semibold">{late}</dd></div>
        </dl>
        <div role="cell" className="flex min-w-0 items-start gap-2 text-xs">
          <StickyNote size={14} strokeWidth={1.75} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
          {c.note ? <span className="line-clamp-2">{c.note.text} <span className="text-muted">· {c.note.by}</span></span> : <span className="text-muted">New client — no style note yet</span>}
        </div>
        <div role="cell" className="flex gap-2 sm:justify-end">
          <Button size="sm" icon={CalendarPlus} className="flex-1 sm:flex-none" aria-label={`Book an appointment for ${c.name}`} onClick={onBook}>Book</Button>
          <Button size="sm" variant="outline" className="flex-1 sm:w-[8.75rem] sm:flex-none" aria-expanded={more} aria-controls={panel} onClick={() => setMore((m) => !m)}>
            Bookings ({rows.length}) <ChevronDown size={14} strokeWidth={1.75} className={`transition-transform ${more ? "rotate-180" : ""}`} aria-hidden="true" />
          </Button>
        </div>
      </article>
      {more && (
        <div role="row"><div role="cell" id={panel} className="grid gap-4 border-t border-line bg-panel/60 px-4 pb-4 pt-3 md:grid-cols-[15rem_minmax(0,1fr)] md:px-5">
          <div>
            <span className="label mb-1.5 block font-medium">Services for</span>
            <GenderSwitch size="sm" label={`Services for ${c.name}`} value={c.gender ?? ""} onChange={async (g) => {
              if (g === c.gender) return;
              const r = await api.setCustomerGender(c, g);
              api.notify(r.ok ? `${c.name}: ${{ men: "men's", women: "women's", all: "all" }[g]} services first` : r.message ?? "Couldn't save that. Try again.", r.ok ? "ok" : "error");
            }} />
          </div>
          <MiniTable title="Bookings" rows={rows} first={(x) => db.services.find((s) => s.id === x.service).name} onOpen={onOpen} empty="No bookings at your branches." />
        </div></div>
      )}
    </li>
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
