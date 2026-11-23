// "Now" for booking rules ($now) and for security windows ($real_now) — architecture §3, ADR-07.
import { config } from "../config.js";

let fixed = config.appClock ? new Date(config.appClock) : null;

/** Rule clock, cut to the minute (PRD §9.2). Fixed by APP_CLOCK in tests and the demo. */
export function now() {
  const d = fixed ? new Date(fixed) : new Date();
  d.setSeconds(0, 0);
  return d;
}
/** Real clock for sign-in counting, token expiry and clean-up — never fixed (audit M4). */
export const realNow = () => new Date();
/** Tests only */
export function setClock(iso) { fixed = iso ? new Date(iso) : null; }
