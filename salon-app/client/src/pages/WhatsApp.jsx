import { useEffect, useRef, useState } from "react";
import { Send, ShieldAlert, Phone, RotateCcw } from "lucide-react";
import Shell from "../components/Shell.jsx";
import { useStore } from "../store.jsx";
import { suggestSlots } from "../lib/rules.js";
import { fmtDate, fmtPhone, stamp } from "../lib/time.js";
import { Avatar } from "../components/ui.jsx";

const NEW_NUMBER = "+919000000009";

// WhatsApp simulator (PRD §14, §22, D10). A phone-shaped chat on this page only: nothing is sent to
// WhatsApp or any phone. Owner and branch managers (audit round 3, C1 — developer's choice); the salon
// number always comes from the signed-in user's own salon, never from the page.
export default function WhatsApp() {
  const { db, user, org, api, log, nowStamp, t } = useStore();
  const [sender, setSender] = useState("+919000000003");
  const [flows, setFlows] = useState({}); // per sender: { step, data, options }
  const [text, setText] = useState("");
  const endRef = useRef(null);
  const flow = flows[sender] ?? { step: "start", options: [{ label: "Hi", value: "hi" }] };
  // Only this salon's simulated messages (audit U3)
  const orgLog = log.filter((m) => m.org === org.id);
  const thread = orgLog.filter((m) => m.sender === sender);
  const cust = () => db.customers.find((c) => c.org === org.id && c.phone === sender);

  useEffect(() => {
    const box = endRef.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [thread.length, flow]);

  const say = (t) => api.logMessage({ sender, dir: "out", text: t });
  const setFlow = (f) => setFlows((all) => ({ ...all, [sender]: f }));
  const menu = () => setFlow({ step: "menu", options: [{ label: "Book an appointment", value: "book" }, { label: "My bookings", value: "mine" }, { label: "Change or cancel", value: "change" }] });

  const offerSlots = (data, intro) => {
    // PRD §9.5 rules 1–3 (audit U4): back-to-back, max 2 per stylist and 5 in total, preferred branch
    // first unless it is full (no free start within 2 hours), next day if nothing is free today.
    const slots = suggestSlots(db, { org: org.id, preferred: data.branch === "any" ? null : data.branch,
      service: data.service, customer: data.customer, door: "whatsapp" });
    if (!slots.length) {
      say("Sorry, I couldn't find a free time in the next 14 days. Reply MENU to start again.");
      return setFlow({ step: "menu", options: [{ label: "Menu", value: "hi" }] });
    }
    const area = db.branches.find((b) => b.id === data.branch)?.area;
    const prefFirst = data.branch === "any" || slots[0].branch === data.branch;
    say(!prefFirst && area ? `${area} has no free time in the next 2 hours. Here are the nearest free times:` : intro);
    setFlow({
      step: "slot", data,
      options: slots.map((x) => ({ label: `${fmtDate(x.date)} ${t(x.start)} · ${db.branches.find((b) => b.id === x.branch).name} · ${x.stylist}`, value: x })),
    });
  };

  const handle = (input, label) => {
    api.logMessage({ sender, dir: "in", text: label ?? input });
    const c = cust();
    const lower = typeof input === "string" ? input.trim().toLowerCase() : "";
    if (lower === "hi" || lower === "menu" || lower === "hello") {
      say(`Hello${c ? ` ${c.name}` : ""}! Welcome to ${org.name.replace(/\.$/, "")}. What would you like to do?`);
      return menu();
    }
    switch (flow.step) {
      case "menu":
        if (input === "book") {
          if (!c) { say("Welcome! What's your name? (We only keep your name and this number.)"); return setFlow({ step: "name", options: [] }); }
          return askService(c.id);
        }
        if (input === "change") {
          // PRD OQ-9 default (W-31): customers do not cancel or move in the chat (audit U2)
          const upcoming = c ? db.appointments.filter((x) => x.customer === c.id && x.state === "booked" && stamp(x.date, x.start) >= nowStamp) : [];
          // PRD W-31: "please call {branch} on {branch_phone}" (fake numbers, decision C-PHONE)
          const branchesOf = [...new Set(upcoming.map((x) => x.branch))].map((id) => db.branches.find((b) => b.id === id));
          const who = branchesOf.length
            ? branchesOf.map((b) => `${b.name} on ${fmtPhone(b.phone)}`).join(" or ")
            : db.branches.filter((b) => b.org === org.id).map((b) => `${b.name} on ${fmtPhone(b.phone)}`).join(", ");
          say(`To change or cancel, please call ${who}. The team will sort it out for you.`);
          return setFlow({ step: "menu", options: [{ label: "Book something else", value: "book" }, { label: "Menu", value: "hi" }] });
        }
        if (input === "mine") {
          const upcoming = c ? db.appointments.filter((x) => x.customer === c.id && x.state === "booked" && stamp(x.date, x.start) >= nowStamp) : [];
          if (!upcoming.length) { say("You have no upcoming bookings."); return menu(); }
          say(upcoming.map((x) => `• ${fmtDate(x.date)} ${t(x.start)}, ${db.services.find((s) => s.id === x.service).name} at ${db.branches.find((b) => b.id === x.branch).name}`).join("\n"));
          return menu();
        }
        break;
      case "name": {
        const r = api.addCustomer({ name: input, phone: sender, via: "WhatsApp" });
        if (!r.ok) { say("Sorry, please type just your name."); return; }
        say(`Thanks, ${r.customer.name}!`);
        return askService(r.customer.id);
      }
      case "service":
        say("Which area suits you?");
        return setFlow({
          step: "area", data: { ...flow.data, service: input },
          options: [...db.branches.filter((b) => b.org === org.id).map((b) => ({ label: b.area, value: b.id })), { label: "Any area", value: "any" }],
        });
      case "area":
        return offerSlots({ ...flow.data, branch: input }, "Here are the next free times:");
      case "slot": {
        const r = api.book({ ...input, customer: flow.data.customer, door: "whatsapp" }, null);
        if (r.ok) {
          const b = db.branches.find((x) => x.id === input.branch);
          say(`Booked ✅ ${db.services.find((s) => s.id === input.service).name}, ${fmtDate(input.date)} at ${t(input.start)}, ${b.name} (${b.address}). Reply MENU for more.`);
          return setFlow({ step: "menu", options: [{ label: "Menu", value: "hi" }] });
        }
        return offerSlots(flow.data, `Sorry, ${t(input.start)} was just taken. Here are other free times:`);
      }
      default:
        break;
    }
    say("Sorry, I didn't understand. Reply MENU to see the options.");
  };

  const askService = (customerId) => {
    say("Which service?");
    setFlow({
      step: "service", data: { customer: customerId },
      options: db.services.filter((s) => s.org === org.id && s.whatsapp && s.active).map((s) => ({ label: `${s.name} (${s.minutes} min)`, value: s.id })),
    });
  };

  const sendText = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    handle(text.trim());
    setText("");
  };

  const people = [...db.customers.filter((c) => c.org === org.id).map((c) => ({ phone: c.phone, name: c.name })), ...(db.customers.some((c) => c.org === org.id && c.phone === NEW_NUMBER) ? [] : [{ phone: NEW_NUMBER, name: "New number" }])];

  return (
    <Shell title="WhatsApp simulator" subtitle="Simulated — nothing is sent to WhatsApp or any phone" showBranch={false}>
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        {/* Phone */}
        <div className="mx-auto w-full max-w-[375px]">
          <div className="mb-3 flex flex-wrap gap-2">
            {people.map((p) => (
              <button key={p.phone} onClick={() => setSender(p.phone)} className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-xs ${sender === p.phone ? "bg-accent text-white" : "bg-white"}`}>
                <Avatar name={p.name} size="xs" /> {p.name}
              </button>
            ))}
          </div>
          <div className="overflow-hidden rounded-[2.2rem] border-[6px] border-ink bg-[#efe7dd] shadow-xl">
            <div className="flex items-center gap-3 bg-success-solid px-4 py-3 text-white">
              <Avatar name={org.name} size="sm" />
              <div className="flex-1">
                <div className="text-sm font-semibold">{org.name}</div>
                <div className="text-[11px] opacity-80">{fmtPhone(org.whatsapp)} · sending as {fmtPhone(sender)}</div>
              </div>
              <button onClick={() => setFlows((f) => ({ ...f, [sender]: undefined }))} title="Restart this chat" className="opacity-80 hover:opacity-100"><RotateCcw size={16} /></button>
            </div>
            <div className="scroll-thin h-[430px] space-y-2 overflow-y-auto p-3">
              {!thread.length && <div className="mx-auto mt-24 max-w-[220px] rounded-xl bg-white/70 p-3 text-center text-xs text-muted">Tap “Hi” to start a conversation as {people.find((p) => p.phone === sender)?.name}.</div>}
              {thread.map((m, i) => (
                <div key={i} className={`flex ${m.dir === "in" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm shadow-sm ${m.dir === "in" ? "rounded-br-sm bg-[#d9fdd3]" : "rounded-bl-sm bg-white"}`}>{m.text}</div>
                </div>
              ))}
              <div className="flex flex-wrap justify-end gap-1.5 pt-1">
                {flow.options?.map((o) => (
                  <button key={o.label} onClick={() => handle(o.value, o.label)} className="rounded-full border border-success/30 bg-white px-3 py-1.5 text-xs font-medium text-success hover:bg-success-soft">{o.label}</button>
                ))}
              </div>
              <div ref={endRef} />
            </div>
            <form onSubmit={sendText} className="flex gap-2 bg-[#f6f1ea] p-2.5">
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder={flow.step === "name" ? "Type your name" : "Message"} className="flex-1 rounded-full bg-white px-4 py-2 text-sm outline-none" />
              <button className="grid h-9 w-9 place-items-center rounded-full bg-success-solid text-white" aria-label="Send"><Send size={15} /></button>
            </form>
          </div>
        </div>

        {/* Message log */}
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-[1.25rem] bg-warning-soft p-4 text-sm text-warning">
            <ShieldAlert size={18} className="mt-0.5 shrink-0" />
            <div>Simulation only. Real WhatsApp needs Razeen's approval, a provider agreement and a privacy notice (PRD §13). Bookings made here use the same rules as the front desk and show “WhatsApp bot” as creator.</div>
          </div>
          <div className="card card-pad">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><Phone size={16} /> Message log <span className="text-xs font-normal text-muted">({orgLog.length}, this salon only, stored on this page only)</span></h2>
            <div className="scroll-thin max-h-[420px] space-y-1.5 overflow-y-auto">
              {[...orgLog].reverse().map((m, i) => (
                <div key={i} className="grid grid-cols-[110px_60px_1fr] gap-2 rounded-xl bg-panel px-3 py-2 text-xs">
                  <span className="text-muted">{fmtPhone(m.sender)}</span>
                  <span className={m.dir === "in" ? "text-accent" : "text-success"}>{m.dir === "in" ? "received" : "reply"}</span>
                  <span className="truncate">{m.text}</span>
                </div>
              ))}
              {!orgLog.length && <div className="text-sm text-muted">No messages yet.</div>}
            </div>
          </div>
          <p className="text-xs text-muted">Signed in as {user.id}. The salon number is taken from your own salon, never from the page.</p>
        </div>
      </div>
    </Shell>
  );
}
