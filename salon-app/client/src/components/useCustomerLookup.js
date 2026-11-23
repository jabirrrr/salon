// Finding a customer by phone (security finding F1). Desk users only receive the customers they need
// (owner: all; branch staff: those with a booking at their branches), so a customer of another branch is
// found by asking the server: POST /api/customers/lookup. That is rate-limited (30 per 10 minutes), so it is
// called only for a COMPLETE 10-digit number that isn't already in the local list — never per keystroke.
import { useEffect, useState } from "react";
import { useStore } from "../store.jsx";
import { tenDigits } from "./PhoneInput.jsx";

/** The 10 digits of a typed phone number, or null when the text isn't a complete phone number. */
export function completePhone(text) {
  const t = String(text ?? "").trim();
  if (!t || /[^\d\s+()-]/.test(t)) return null; // letters → it's a name search
  const d = tenDigits(t);
  return d.length === 10 ? d : null;
}

/**
 * state: null (nothing to look up) | { status: "loading" | "found" | "not_found" | "error", digits, customer?, result? }
 * `known` = the customers already on screen; a number found there is never sent to the server.
 * A found customer is added to the local list (api.rememberCustomer) and passed to onFound.
 */
export function useCustomerLookup(text, known, onFound) {
  const { api } = useStore();
  const digits = completePhone(text);
  const inList = digits ? known.some((c) => (c.phone ?? "").endsWith(digits)) : false;
  const [state, setState] = useState(null);

  useEffect(() => {
    if (!digits || inList) { setState(null); return; }
    if (state?.digits === digits && state.status !== "loading") return; // already answered for this number
    let live = true;
    setState({ status: "loading", digits });
    api.lookupCustomer(digits).then((r) => {
      if (!live) return;
      if (!r.ok) setState({ status: "error", digits, result: { ...r, message: lookupMessage(r) } });
      else if (r.found) {
        const c = api.rememberCustomer({ ...r.customer, phone: r.customer.phone ?? `+91${digits}` });
        setState({ status: "found", digits, customer: c });
        onFound?.(c);
      }
      else setState({ status: "not_found", digits });
    });
    return () => { live = false; };
    // only a new complete number (or it appearing in the list) starts a lookup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits, inList]);

  return digits && !inList ? state : null;
}

/** Plain words for the lookup errors (400 / 429 / others). */
export function lookupMessage(r) {
  if (r.status === 429) return "Too many phone lookups. Please wait 10 minutes, then try again.";
  if (r.status === 400 || r.code === "VALIDATION_FAILED") return "That isn't a valid test number. Use a number like 90000 00012.";
  if (r.status === 403) return "Only front-desk staff can look up customers.";
  if (r.status === 404) return "Finding customers by phone isn't available on this server yet.";
  return r.message;
}
