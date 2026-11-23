// App state for the prototype: the seed copied into memory. Nothing is saved — a page reload
// starts again from the seed. In later milestones every action below becomes an /api call.
import { createContext, useContext, useMemo, useReducer } from "react";
import * as seed from "./data/seed.js";
import { canTransition, checkBooking, ERRORS, nowStamp, stylistsAt } from "./lib/rules.js";
import { NOW } from "./data/seed.js";
import { fmtBoth, fmtT, isFakePhone, normalisePhone } from "./lib/time.js";

const Ctx = createContext(null);

const readTimeFmt = () => {
  try { return localStorage.getItem("salon.timeFmt") === "12h" ? "12h" : "24h"; } catch { return "24h"; }
};

const initial = () => ({
  db: {
    orgs: seed.ORGS, branches: seed.BRANCHES, users: seed.USERS, shifts: seed.SHIFTS, services: seed.SERVICES,
    customers: seed.CUSTOMERS, absences: seed.ABSENCES, closures: seed.CLOSURES, appointments: seed.APPOINTMENTS,
  },
  userId: null,
  branchId: null,
  toasts: [],
  log: [], // simulated message log (WhatsApp door) — nothing is ever sent
  seq: 1,
  // How times are shown: "24h" (13:15) or "12h" (1:15 PM). Kept in this browser only.
  timeFmt: readTimeFmt(),
});

function reducer(state, action) {
  switch (action.type) {
    case "login": {
      const user = state.db.users.find((u) => u.id === action.userId);
      const branches = user.branches === "all" ? state.db.branches.filter((b) => b.org === user.org).map((b) => b.id) : user.branches;
      // Demo default: open Central (the busiest seed branch) when the user may see it.
      return { ...state, userId: user.id, branchId: branches.includes("central") ? "central" : branches[0] ?? null };
    }
    case "logout":
      return { ...state, userId: null, branchId: null };
    case "branch":
      return { ...state, branchId: action.branchId };
    case "db":
      return { ...state, db: action.fn(state.db), seq: state.seq + 1 };
    case "toast":
      return { ...state, toasts: [...state.toasts, { id: Date.now() + Math.random(), ...action.toast }].slice(-3) };
    case "untoast":
      return { ...state, toasts: state.toasts.filter((t) => t.id !== action.id) };
    case "timeFmt":
      try { localStorage.setItem("salon.timeFmt", action.value); } catch { /* storage blocked: keep it for this visit only */ }
      return { ...state, timeFmt: action.value };
    case "log":
      return { ...state, log: [...state.log, { at: `${NOW.date}T${NOW.time}`, ...action.entry }] };
    default:
      return state;
  }
}

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, initial);
  const { db } = state;
  const user = db.users.find((u) => u.id === state.userId) ?? null;
  const org = user ? db.orgs.find((o) => o.id === user.org) : null;

  const api = useMemo(() => {
    // New ids can never clash with seed ids (audit K2: seed has W01/W02, so "W01" for a new
    // WhatsApp booking cancelled the wrong customer's booking). Format: NEW-WA-1, NEW-DK-2, …
    const taken = new Set([...db.appointments, ...db.customers, ...db.closures].map((x) => x.id));
    const nextId = (kind) => {
      let n = state.seq;
      while (taken.has(`NEW-${kind}-${n}`)) n += 1;
      return `NEW-${kind}-${n}`;
    };
    const fail = (code) => ({ ok: false, code, message: ERRORS[code]?.staff ?? "Not found." });
    const update = (fn) => dispatch({ type: "db", fn });

    return {
      login: (userId) => dispatch({ type: "login", userId }),
      logout: () => dispatch({ type: "logout" }),
      setBranch: (branchId) => dispatch({ type: "branch", branchId }),
      dismissToast: (id) => dispatch({ type: "untoast", id }),
      notify: (text, tone = "ok") => dispatch({ type: "toast", toast: { text, tone } }),

      // Create a booking (front desk or the simulated WhatsApp door — the same checks for both).
      book(req, actor = user) {
        const r = checkBooking(db, actor, { ...req, org: req.org ?? actor?.org ?? "demo" });
        if (!r.ok) return fail(r.code);
        const id = nextId(req.door === "whatsapp" ? "WA" : "DK");
        const appt = {
          id, org: req.org ?? actor.org, branch: req.branch, date: req.date, start: req.start, stylist: req.stylist,
          customer: req.customer, service: req.service, source: req.door === "whatsapp" ? "whatsapp" : "desk",
          state: "booked", createdBy: req.door === "whatsapp" ? null : actor.id, createdAt: `${NOW.date}T${NOW.time}`,
          price: db.services.find((s) => s.id === req.service).price,
        };
        update((d) => ({ ...d, appointments: [...d.appointments, appt] }));
        return { ok: true, appt };
      },

      // Cancel / no-show / complete (PRD §8, D2)
      setState(apptId, action, extra = {}) {
        const appt = db.appointments.find((x) => x.id === apptId);
        const r = canTransition(db, appt, action);
        if (!r.ok) return fail(r.code);
        const next = { cancel: "cancelled", no_show: "no_show", complete: "completed" }[action];
        update((d) => ({
          ...d,
          appointments: d.appointments.map((x) =>
            x.id === apptId
              ? { ...x, state: next, ...(action === "cancel" ? { cancel: { by: extra.by, at: `${NOW.date}T${NOW.time}`, note: extra.note, actor: extra.actor ?? user?.id } } : {}) }
              : x
          ),
        }));
        return { ok: true };
      },

      // Reschedule = old row becomes `rescheduled`, a new `booked` row is created (same branch only).
      move(apptId, to, reason, note) {
        const old = db.appointments.find((x) => x.id === apptId);
        const t = canTransition(db, old, "move");
        if (!t.ok) return fail(t.code);
        const r = checkBooking(db, user, { org: old.org, branch: old.branch, service: old.service, customer: old.customer, door: "desk", excludeId: old.id, ...to });
        if (!r.ok) return fail(r.code);
        const id = nextId("DK");
        update((d) => ({
          ...d,
          appointments: [
            ...d.appointments.map((x) => (x.id === apptId ? { ...x, state: "rescheduled", movedTo: id, moveReason: reason, moveNote: note } : x)),
            { ...old, id, ...to, state: "booked", source: "desk", createdBy: user.id, replaces: old.id, movedTo: undefined, cancel: undefined, rating: undefined, createdAt: `${NOW.date}T${NOW.time}` },
          ],
        }));
        return { ok: true, id };
      },

      addCustomer({ name, phone, via }) {
        const e164 = normalisePhone(phone);
        if (!name?.trim() || !e164) return { ok: false, code: "VALIDATION_FAILED", message: "Enter a name and a 10-digit phone number." };
        if (!isFakePhone(e164)) return { ok: false, code: "VALIDATION_FAILED", message: "Please use a test number (90000 00xxx). Tap “Use a test number” to fill one in." };
        const orgId = user?.org ?? "demo";
        const existing = db.customers.find((c) => c.org === orgId && c.phone === e164);
        if (existing) return { ok: false, code: "DUPLICATE_PHONE", message: ERRORS.DUPLICATE_PHONE.staff, existing };
        const c = { id: nextId("CUS"), org: orgId, name: name.trim(), phone: e164, createdVia: via, photoConsent: false, note: null };
        update((d) => ({ ...d, customers: [...d.customers, c] }));
        return { ok: true, customer: c };
      },

      saveNote(customerId, text, by) {
        update((d) => ({ ...d, customers: d.customers.map((c) => (c.id === customerId ? { ...c, note: { ...(c.note ?? {}), text, by } } : c)) }));
        return { ok: true };
      },

      addClosure({ branch, from, to, label }) {
        if (!from || !to || to < from || !label?.trim()) return { ok: false, code: "VALIDATION_FAILED", message: "Enter a label and a valid date range." };
        update((d) => ({ ...d, closures: [...d.closures, { id: nextId("CL"), branch, from, to, label: label.trim(), addedBy: user.id }] }));
        return { ok: true };
      },
      removeClosure(id) {
        update((d) => ({ ...d, closures: d.closures.filter((c) => c.id !== id) }));
        return { ok: true };
      },
      addAbsence({ stylist, date, reason }) {
        if (!stylist || !date || !reason?.trim()) return { ok: false, code: "VALIDATION_FAILED", message: "Choose a stylist, a date and a reason." };
        if (db.absences.some((x) => x.stylist === stylist && x.date === date)) return { ok: false, code: "VALIDATION_FAILED", message: "That absence is already recorded." };
        update((d) => ({ ...d, absences: [...d.absences, { stylist, date, reason: reason.trim(), recordedBy: user.id }] }));
        return { ok: true };
      },
      removeAbsence(stylist, date) {
        update((d) => ({ ...d, absences: d.absences.filter((x) => !(x.stylist === stylist && x.date === date)) }));
        return { ok: true };
      },
      toggleService(id) {
        update((d) => ({ ...d, services: d.services.map((s) => (s.id === id ? { ...s, whatsapp: !s.whatsapp } : s)) }));
      },
      // Each simulated message belongs to one salon (audit U3): other salons never see it.
      logMessage: (entry) => dispatch({ type: "log", entry: { org: user?.org, ...entry } }),
      setTimeFmt: (value) => dispatch({ type: "timeFmt", value }),
    };
  }, [db, state.seq, user]);

  const value = {
    ...state,
    user,
    org,
    api,
    now: NOW,
    t: (hhmm) => fmtT(hhmm, state.timeFmt), // a time in the chosen format
    tBoth: (hhmm) => fmtBoth(hhmm, state.timeFmt), // both formats, for time pickers
    nowStamp: nowStamp(),
    // Branches the signed-in user may open (PRD §6 deny-by-default)
    myBranches: user
      ? db.branches.filter((b) => b.org === user.org && (user.branches === "all" || user.branches.includes(b.id)))
      : [],
    stylistsAt: (b) => stylistsAt(db, b),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
