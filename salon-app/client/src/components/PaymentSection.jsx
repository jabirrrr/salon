import { useEffect, useRef, useState } from "react";
import { Wallet, Link2, Send, Copy, ExternalLink, Banknote, CreditCard, QrCode, Undo2, CheckCircle2, Hourglass } from "lucide-react";
import { useStore } from "../store.jsx";
import { rupees, stamp } from "../lib/time.js";
import { Button, ErrorNote, inputCls } from "./ui.jsx";
import CustomerPayScreen from "./CustomerPayScreen.jsx";

// 019 (decision PAY-1, developer 2026-12-07): the customer pays the salon after the visit. In the booking panel, for
// the desk (owner, general manager, branch manager, receptionist), once the visit has started or is completed:
// a Razorpay payment link (show it as a big QR for the customer to scan, open Razorpay's page here, or send it on
// WhatsApp), or mark cash / card
// machine / UPI to the salon's own QR. The owner or a manager can undo a desk mark, with a reason.
// Razorpay TEST mode only until Razeen approves real payments (PRD §4 kept payments out of the MVP).
const DESK = ["owner", "gm", "manager", "receptionist"];
const MARKS = [   // short labels fit three across on a phone; the confirm step says what each one means
  { method: "cash", label: "Cash", how: "in cash", icon: Banknote },
  { method: "card", label: "Card", how: "on the card machine", icon: CreditCard },
  { method: "upi", label: "UPI", how: "by UPI to the salon's own QR", icon: QrCode },
];
const METHOD = { cash: "Cash", card: "Card machine", upi: "UPI to the salon's QR", online: "Online (Razorpay)" };
const VIA = { upi: "UPI", card: "card", netbanking: "netbanking", wallet: "wallet", emi: "EMI" };
const WA_WHY = {
  not_allowed: "This customer can't get WhatsApp messages from the salon right now (not on the allowed list, or the salon isn't on WhatsApp).",
  window_closed: "WhatsApp allows a message only within 24 hours of the customer's last message. Show the QR to the customer here instead.",
};
const ONLINE_WHY = {
  off: "Online payments aren't set up yet (Razorpay keys). You can still mark cash, card or UPI.",
  live_locked: "Real payments are switched off until the owner approves them.",
};
const clock = (iso) => new Date(iso).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });

export default function PaymentSection({ appt }) {
  const { db, user, api, nowStamp } = useStore();
  const show = DESK.includes(user.role) &&
    (appt.state === "completed" || (appt.state === "booked" && nowStamp >= stamp(appt.date, appt.start)));
  const [p, setP] = useState(null);
  const [amount, setAmount] = useState("");
  const [confirm, setConfirm] = useState(null);      // a MARKS item, or "undo"
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);       // the big-QR screen for the customer (CustomerPayScreen)
  const live = useRef(true);

  const load = async () => {
    const r = await api.payment(appt.id);
    if (!live.current || !r.ok) return;
    setP(r.data);
    if (r.data.paid && !appt.paid) api.reload();        // paid on Razorpay meanwhile: refresh the day and the Dashboard
  };
  useEffect(() => {
    live.current = true;
    setP(null); setAmount(""); setConfirm(null); setResult(null); setQrOpen(false);
    if (show) load();
    return () => { live.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appt.id, show]);
  useEffect(() => { if (show && p && appt.paid && !p.paid) load(); }, [appt.paid?.at]);   // eslint-disable-line react-hooks/exhaustive-deps
  // While a link is open, ask every 4 s: Razorpay's webhook does it on the live site, the laptop gets none.
  const waiting = !!(p && p.link && !p.paid);
  useEffect(() => {
    if (!waiting) return undefined;
    const h = setInterval(load, 4000);
    return () => clearInterval(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, appt.id]);
  // the amount box starts at the open link's amount, else the booked price
  useEffect(() => { if (p && amount === "") setAmount(String(p.link?.amount ?? p.price)); }, [p]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!show) return null;

  const amt = () => {
    const n = Number(String(amount).replace(/[,₹\s]/g, ""));
    return Number.isFinite(n) && n >= 1 && n <= 100000 ? Math.round(n * 100) / 100 : null;
  };
  const run = async (fn, done) => {
    if (busy) return;
    setBusy(true); setResult(null);
    const r = await fn();
    setBusy(false);
    if (!r.ok) { setResult(r); if (["ALREADY_PAID", "NOT_PAID"].includes(r.code)) load(); return; }
    if (r.data) setP(r.data);
    setConfirm(null); setReason("");
    if (done) api.notify(done);
  };
  const badAmount = () => setResult({ ok: false, message: "Enter an amount from ₹1 to ₹1,00,000." });
  const makeLink = () => { const n = amt(); if (n == null) return badAmount(); run(() => api.paymentLink(appt.id, n), "Payment link ready"); };
  const mark = (m) => { const n = amt(); if (n == null) return badAmount(); run(() => api.markPaid(appt.id, m.method, n), `Marked paid: ${m.label}`); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(p.link.url); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch { setResult({ ok: false, message: "Couldn't copy. Select the link and copy it by hand." }); }
  };
  const n = amt();
  const linkStale = p?.link && n != null && n !== p.link.amount;      // the desk changed the amount after making the link

  return (
    <section className="mt-6 border-t border-line pt-5" aria-label="Payment">
      <div className="mb-3 flex items-center gap-2">
        <Wallet size={16} className="text-muted" aria-hidden="true" />
        <span className="text-sm font-medium">Payment</span>
        {p && <span className={`pill ml-auto ${p.paid ? "pill-completed" : "pill-needs"}`}>{p.paid ? "Paid" : "Not paid"}</span>}
      </div>

      {!p ? (
        <div className="skeleton h-24 rounded-2xl" aria-hidden="true" />
      ) : p.paid ? (
        <>
          <div className="rounded-2xl bg-success-soft px-4 py-3 text-sm">
            <div className="flex items-center gap-2 font-medium"><CheckCircle2 size={16} className="text-success" aria-hidden="true" /> Paid {rupees(p.paid.amount)}</div>
            <div className="mt-0.5 text-xs text-muted">
              {METHOD[p.paid.method]}{p.paid.via ? ` · ${VIA[p.paid.via] ?? p.paid.via}` : ""} · {clock(p.paid.at)}
              {p.paid.by ? ` · ${p.paid.method === "online" ? "link by" : "marked by"} ${p.paid.by}` : ""}
            </div>
          </div>
          {p.paid.method === "online" && <p className="mt-2 text-xs text-muted">Refunds are made in Razorpay's dashboard, not here.</p>}
          {p.paid.canUndo && confirm !== "undo" && (
            <Button variant="ghost" size="sm" icon={Undo2} className="mt-2" onClick={() => { setConfirm("undo"); setResult(null); }}>Undo (marked by mistake)</Button>
          )}
          {confirm === "undo" && (
            <div className="mt-3 space-y-2">
              <label className="block">
                <span className="label mb-1 block font-medium">Why undo it? (required)</span>
                <input className={inputCls} value={reason} maxLength={200} autoFocus placeholder="e.g. marked the wrong booking"
                  onChange={(e) => setReason(e.target.value)} />
              </label>
              <div className="flex justify-end gap-2">
                <Button variant="soft" onClick={() => setConfirm(null)}>Back</Button>
                <Button variant="danger" disabled={busy || reason.trim().length < 3} onClick={() => run(() => api.undoPayment(appt.id, reason.trim()), "Payment mark undone")}>Undo payment</Button>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <label className="flex items-center gap-3">
            <span className="label shrink-0 font-medium">Amount (₹)</span>
            <input className={`${inputCls} max-w-36`} inputMode="decimal" value={amount} maxLength={9} aria-describedby={`price-${appt.id}`}
              onChange={(e) => { setAmount(e.target.value.replace(/[^\d.]/g, "")); setResult(null); }} />
            <span id={`price-${appt.id}`} className="text-xs text-muted">Booked price {rupees(p.price)}</span>
          </label>

          {/* online: a Razorpay link */}
          <div className="mt-3 rounded-2xl bg-panel p-3">
            {p.link && !linkStale ? (
              <>
                <div className="flex items-center gap-2 text-sm">
                  <Hourglass size={14} className="shrink-0 text-muted" aria-hidden="true" />
                  <span>Link for {rupees(p.link.amount)}: waiting for the customer to pay</span>
                </div>
                <p className="mt-0.5 text-xs text-muted">
                  Made {clock(p.link.createdAt)}{p.link.sentAt ? ` · sent on WhatsApp ${clock(p.link.sentAt)}` : ""} · updates by itself
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button icon={QrCode} className="col-span-2" onClick={() => setQrOpen(true)}>Show QR to customer</Button>
                  <Button variant="soft" icon={Send} disabled={busy || p.whatsapp !== "ok"} title={WA_WHY[p.whatsapp]}
                    onClick={() => run(() => api.sendPaymentLink(appt.id), "Payment link sent on WhatsApp")}>{p.link.sentAt ? "Send again" : "Send on WhatsApp"}</Button>
                  <Button variant="soft" icon={Copy} onClick={copy}>{copied ? "Copied" : "Copy link"}</Button>
                  <a href={p.link.url} target="_blank" rel="noreferrer noopener"
                    className="focus-ring col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-ink hover:bg-panel-hover md:min-h-10">
                    <ExternalLink size={16} aria-hidden="true" /> Open Razorpay's payment page
                  </a>
                </div>
                {p.whatsapp && p.whatsapp !== "ok" && <p className="mt-2 text-xs text-muted">{WA_WHY[p.whatsapp]}</p>}
              </>
            ) : (
              <>
                <Button icon={Link2} className="w-full" disabled={busy || p.online !== "ready"} onClick={makeLink}>
                  {linkStale ? `Make a new link for ${n != null ? rupees(n) : "this amount"}` : "Payment link (UPI, card, netbanking)"}
                </Button>
                <p className="mt-2 text-xs text-muted">
                  {p.online !== "ready" ? ONLINE_WHY[p.online] : linkStale ? `The open link is for ${rupees(p.link.amount)}. A new link replaces it.` : "Razorpay test mode: no real money moves."}
                </p>
              </>
            )}
          </div>

          {/* money taken outside the app */}
          {!confirm ? (
            <>
              <div className="label mb-1.5 mt-4 font-medium">Or mark paid at the desk</div>
              <div className="grid grid-cols-3 gap-2">
                {MARKS.map((m) => (
                  <Button key={m.method} variant="soft" icon={m.icon} className="!min-w-0 px-2" disabled={busy} title={`Paid ${m.how}`}
                    onClick={() => { setConfirm(m); setResult(null); }}>{m.label}</Button>
                ))}
              </div>
            </>
          ) : (
            <div className="mt-4 rounded-2xl border border-line p-3">
              <div className="text-sm font-medium">Mark {n != null ? rupees(n) : "this amount"} paid {confirm.how}?</div>
              <p className="mt-0.5 text-xs text-muted">
                {p.link ? "The open payment link will be cancelled, so the customer can't pay twice. " : ""}Only the owner or a manager can undo this.
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <Button variant="soft" onClick={() => setConfirm(null)}>Back</Button>
                <Button disabled={busy} onClick={() => mark(confirm)}>Mark paid</Button>
              </div>
            </div>
          )}
        </>
      )}

      {p?.undone?.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-muted">
          {p.undone.map((u, i) => (
            <li key={i}>Undone: {rupees(u.amount)} {METHOD[u.method]?.toLowerCase()} · {clock(u.at)}{u.by ? ` · by ${u.by}` : ""} · "{u.reason}"</li>
          ))}
        </ul>
      )}
      <ErrorNote result={result} />
      {qrOpen && p && (
        <CustomerPayScreen link={p.link} paid={p.paid} testMode={p.testMode} onClose={() => setQrOpen(false)}
          service={db.services.find((x) => x.id === appt.service)?.name} branch={db.branches.find((x) => x.id === appt.branch)?.name} />
      )}
    </section>
  );
}
