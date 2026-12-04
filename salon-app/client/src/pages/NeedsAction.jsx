import { useState } from "react";
import { CalendarClock, Ban, PartyPopper } from "lucide-react";
import Shell from "../components/Shell.jsx";
import AppointmentPanel from "../components/AppointmentPanel.jsx";
import { useStore } from "../store.jsx";
import { needsAction } from "../lib/rules.js";
import { fmtDate } from "../lib/time.js";
import { Avatar, Button, Empty, SourceTag } from "../components/ui.jsx";

// W10 Needs action: bookings a closure, absence or shift change made impossible. Nothing is cancelled
// automatically (D5) — a person decides to move or cancel.
export default function NeedsAction() {
  const { db, myBranches, api, t } = useStore();
  const [open, setOpen] = useState(null);
  const items = needsAction(db, myBranches.map((b) => b.id));

  const cancel = async (id) => {
    const r = await api.setState(id, "cancel", { by: "salon", note: "Needs action" });
    api.notify(r.ok ? "Cancelled by the salon (never counts as late)" : r.message, r.ok ? "ok" : "error");
  };

  return (
    <Shell title="Needs action" subtitle="Bookings that can no longer happen as planned" showBranch={false}>
      {!items.length ? (
        <Empty icon={PartyPopper} title="Nothing needs action.">Bookings appear here when a closure, absence or shift change affects them.</Empty>
      ) : (
        <div className="space-y-3">
          {items.map(({ appt, reason }) => {
            const c = db.customers.find((x) => x.id === appt.customer);
            const svc = db.services.find((x) => x.id === appt.service);
            const br = db.branches.find((x) => x.id === appt.branch);
            return (
              <div key={appt.id} className="rise card flex flex-wrap items-center gap-4 p-4">
                <Avatar name={c.name} />
                <div className="min-w-40 flex-1">
                  <div className="font-medium">{c.name}</div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    {fmtDate(appt.date)} · {t(appt.start)} · {svc.name} · {appt.stylist} · {br.name} <SourceTag source={appt.source} />
                  </div>
                </div>
                <span className="pill pill-needs !pr-3">{reason}</span>
                <div className="flex gap-2">
                  <Button variant="secondary" icon={CalendarClock} onClick={() => setOpen(appt.id)}>Move</Button>
                  <Button variant="danger-outline" icon={Ban} onClick={() => cancel(appt.id)}>Cancel</Button>
                </div>
              </div>
            );
          })}
          <p className="px-1 text-xs text-muted">"Cancel" records a salon cancellation, which never counts as late. "Move" opens the booking so you can pick a new time at the same branch.</p>
        </div>
      )}
      {open && <AppointmentPanel key={open} apptId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </Shell>
  );
}
