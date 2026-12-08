import { useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import qrcode from "qrcode-generator";
import { Camera, CheckCircle2, Hourglass, X } from "lucide-react";
import { rupees } from "../lib/time.js";

// The desk turns the screen to the customer (developer 2026-12-08: the QR on Razorpay's own page is too small, and
// Razorpay has no setting to make it bigger). A big QR of the Razorpay payment link: the customer scans it with the
// phone camera, Razorpay's page opens on their phone, and they pay there (UPI app, card, netbanking). The QR holds
// only the link, never the customer's name or phone. It updates by itself: PaymentSection keeps asking every 4 s
// while the link is open (Razorpay's webhook does it on the live site), and this screen then turns Paid.
// Nothing on the screen closes it by a tap (the customer may touch it): only Close / Done or Escape at the desk.
const QUIET = 4;   // the white margin scanners need around a QR, in QR squares

/** The dark squares of the QR as one SVG path (one rectangle per run of dark squares in a row). */
function qrPath(text) {
  const qr = qrcode(0, "M");        // smallest version that fits; medium error correction
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.isDark(r, c)) continue;
      let run = 1;
      while (c + run < n && qr.isDark(r, c + run)) run++;
      d += `M${c + QUIET} ${r + QUIET}h${run}v1h-${run}z`;
      c += run - 1;
    }
  }
  return { d, size: n + QUIET * 2 };
}

const VIA = { upi: "UPI", card: "card", netbanking: "netbanking", wallet: "wallet", emi: "EMI" };
const clock = (iso) => new Date(iso).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });

export default function CustomerPayScreen({ link, paid, service, branch, testMode, onClose }) {
  const closeBtn = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  // What had focus when the screen opened (read during the first render), to give it back on close.
  const opener = useRef(typeof document !== "undefined" ? document.activeElement : null);
  const url = link?.url ?? "";
  const qr = useMemo(() => (/^https:\/\/\S+$/.test(url) ? qrPath(url) : null), [url]);
  const amount = paid?.amount ?? link?.amount;

  useEffect(() => {
    const before = opener.current;
    closeBtn.current?.focus({ preventScroll: true });
    const k = (e) => {
      // preventDefault also tells the booking panel underneath not to close on this Escape
      if (e.key === "Escape") { e.preventDefault(); close.current(); return; }
      if (e.key === "Tab") { e.preventDefault(); closeBtn.current?.focus(); }   // the only control on this screen
    };
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); if (before?.isConnected) before.focus?.({ preventScroll: true }); };
  }, []);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={amount != null ? `Pay ${rupees(amount)} by QR` : "Pay by QR"}
      className="rise fixed inset-0 z-[65] flex flex-col overflow-y-auto bg-surface">
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="min-w-0 truncate text-sm text-muted">{branch}</div>
        <div className="flex shrink-0 items-center gap-2">
          {testMode && <span className="pill pill-no_show">Test mode</span>}
          <button ref={closeBtn} type="button" onClick={() => close.current()}
            className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-full bg-panel px-4 text-sm font-medium text-ink transition hover:bg-panel-hover">
            <X size={16} aria-hidden="true" /> {paid ? "Done" : "Close"}
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 pb-8 text-center">
        {service && <div className="text-base text-muted">{service}</div>}
        {amount != null && <div className="mt-1 text-4xl font-medium tracking-tight sm:text-5xl">{rupees(amount)}</div>}

        {paid ? (
          <div className="rise mt-6 flex flex-col items-center gap-3 rounded-3xl bg-success-soft px-10 py-10 sm:px-16" aria-live="polite">
            <CheckCircle2 size={72} strokeWidth={1.75} className="text-success" aria-hidden="true" />
            <div className="text-2xl font-medium">Paid. Thank you</div>
            <div className="text-sm text-muted">{paid.via ? `${VIA[paid.via] ?? paid.via} · ` : ""}{clock(paid.at)}</div>
          </div>
        ) : qr ? (
          <>
            <div className="mt-5 rounded-3xl border border-line-strong bg-white p-2">
              <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR code of the payment link" shapeRendering="crispEdges"
                style={{ width: "min(50vh, 86vw, 520px)", height: "min(50vh, 86vw, 520px)", minWidth: 220, minHeight: 220, display: "block" }}>
                <rect width={qr.size} height={qr.size} fill="#ffffff" />
                <path d={qr.d} fill="#111111" />
              </svg>
            </div>
            <div className="mt-5 flex items-center gap-2 text-lg font-medium">
              <Camera size={22} aria-hidden="true" /> Scan with your phone camera
            </div>
            <p className="mt-1 max-w-md text-sm text-muted">
              Razorpay's page opens on your phone. Pay there by UPI app, card or netbanking.
              {testMode ? " Test mode: use Razorpay's test card or Netbanking; no real money moves." : ""}
            </p>
            <p className="mt-4 flex items-center gap-2 text-sm text-muted" aria-live="polite">
              <Hourglass size={14} aria-hidden="true" /> Waiting for payment · updates by itself
            </p>
          </>
        ) : (
          <p className="mt-6 max-w-sm text-sm text-muted" aria-live="polite">
            {link ? "This link can't be shown as a QR. Use Copy link or Send on WhatsApp instead."
              : "This payment link is closed. Close this screen and make a new link."}
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}
