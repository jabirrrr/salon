import Shell from "../components/Shell.jsx";
import { Users, Scissors, MessageCircle } from "lucide-react";
import { useStore } from "../store.jsx";
import { rupees } from "../lib/time.js";
import { Avatar } from "../components/ui.jsx";

// W4 Staff and services. Owner: everyone, and can change services (salon-wide).
// Branch manager (decision R-1): staff of their own branch only; services are read-only.
// Adding staff and editing prices arrive with the back end.
export default function Setup() {
  const { db, user, org, api, myBranches } = useStore();
  const isOwner = user.role === "owner";
  const mine = myBranches.map((b) => b.id);
  const staff = db.users.filter((u) => u.org === user.org && (isOwner || (u.branches !== "all" && u.branches.some((b) => mine.includes(b)))));
  const services = db.services.filter((s) => s.org === user.org);
  const branchNames = (u) => (u.branches === "all" ? "All branches" : u.branches.length ? u.branches.map((b) => db.branches.find((x) => x.id === b)?.name).filter(Boolean).join(", ") || "Another branch" : "No branch");

  return (
    <Shell title="Staff & services" subtitle={isOwner ? org.name : `${myBranches.map((b) => b.name).join(", ")} branch · services are set by the owner`} showBranch={false}>
      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><Users size={17} /> Staff ({staff.length})</h2>
          <div className="space-y-2">
            {staff.map((u) => (
              <div key={u.id} className="flex items-center gap-3 rounded-2xl bg-panel px-3 py-2.5">
                <Avatar name={u.id} size="sm" />
                <div className="flex-1">
                  <div className="text-sm font-semibold">{u.id}</div>
                  <div className="label">{u.label}</div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs ${u.branches !== "all" && !u.branches.length ? "bg-[#ffe3e6] text-[#a1203a]" : "bg-white"}`}>{branchNames(u)}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">{isOwner ? "You manage staff at every branch." : "You manage staff at your branch."} Adding staff with a one-time password (W1b) comes with the back end.</p>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><Scissors size={17} /> Services</h2>
          <div className="space-y-2">
            {services.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-2xl bg-panel px-4 py-3">
                <div className="flex-1">
                  <div className="text-sm font-semibold">{s.name}</div>
                  <div className="label">{s.minutes} min · {rupees(s.price)}</div>
                </div>
                <label className={`flex items-center gap-2 text-xs ${isOwner ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`} title={isOwner ? undefined : "Only the owner can change services (they are shared by every branch)"}>
                  <MessageCircle size={14} className="text-muted" /> WhatsApp
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={s.whatsapp}
                    disabled={!isOwner}
                    onChange={async () => {
                      const r = await api.toggleService(s.id);
                      api.notify(r.ok ? `${s.name}: ${s.whatsapp ? "front desk only" : "bookable on WhatsApp"}` : r.message, r.ok ? "ok" : "error");
                    }}
                  />
                  <span className="relative h-6 w-11 rounded-full bg-[#dfc9a6] transition peer-checked:bg-[#2fbf86] after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5" />
                </label>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Shell>
  );
}
