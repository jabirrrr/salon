// App state: everything comes from the server. After sign-in the screens load GET /api/bootstrap
// (the data the signed-in user may see, in the shapes the screens use) and every change is an /api
// call followed by a fresh bootstrap. The server decides; the rules in lib/rules.js only give early
// hints on screen (greyed-out times, "is free" messages, slot search).
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from "react";
import { setRuleClock, stylistsAt } from "./lib/rules.js";
import { clearPhotoCache, forgetPhoto } from "./lib/photoCache.js";
import { fmtBoth, fmtT, isFakePhone, normalisePhone, stamp } from "./lib/time.js";

const Ctx = createContext(null);

const readTimeFmt = () => {
  try { return localStorage.getItem("salon.timeFmt") === "12h" ? "12h" : "24h"; } catch { return "24h"; }
};

const EMPTY_DB = { orgs: [], branches: [], users: [], shifts: [], services: [], customers: [], absences: [], closures: [], appointments: [], breaks: [], photos: [], staffServices: [], servicesOff: [] };
const ROLE_UI = { owner: "owner", general_manager: "gm", branch_manager: "manager", receptionist: "receptionist", stylist: "stylist" };
const LABEL = { owner: "Owner", general_manager: "General manager", branch_manager: "Branch manager", receptionist: "Receptionist", stylist: "Stylist" };

const initial = () => ({
  db: EMPTY_DB,
  now: { date: "", time: "" },
  me: null, // GET /api/auth/me answer
  booting: true, // true until we know whether a session exists
  // Customers found by phone lookup or just added (F1: bootstrap only sends the customers this user needs).
  // Kept until sign-out so a reload of bootstrap doesn't make them disappear from the screen.
  extraCustomers: [],
  branchId: null,
  toasts: [],
  timeFmt: readTimeFmt(),
});

function reducer(state, action) {
  switch (action.type) {
    case "loaded": {
      // Keep the chosen branch if it is still allowed; else Central (busiest seed branch) or the first one.
      const ids = action.db.branches.map((b) => b.id);
      const branchId = ids.includes(state.branchId) ? state.branchId : ids.includes("central") ? "central" : ids[0] ?? null;
      return { ...state, db: action.db, now: action.now, me: action.me ?? state.me, booting: false, branchId };
    }
    case "mustChangePassword":
      // M10: signed in with a temporary password. Nothing else loads until they choose their own (server says 403).
      return { ...state, db: EMPTY_DB, me: action.me, booting: false, branchId: null };
    case "signedOut":
      clearPhotoCache();
      return { ...state, db: EMPTY_DB, me: null, branchId: null, booting: false, extraCustomers: [] };
    case "rememberCustomer":
      return { ...state, extraCustomers: [...state.extraCustomers.filter((c) => c.id !== action.customer.id), action.customer] };
    case "branch":
      return { ...state, branchId: action.branchId };
    case "toast":
      return { ...state, toasts: [...state.toasts, { id: Date.now() + Math.random(), ...action.toast }].slice(-3) };
    case "untoast":
      return { ...state, toasts: state.toasts.filter((t) => t.id !== action.id) };
    case "timeFmt":
      try { localStorage.setItem("salon.timeFmt", action.value); } catch { /* storage blocked: keep it for this visit only */ }
      return { ...state, timeFmt: action.value };
    default:
      return state;
  }
}

/** One request to the server. Always resolves: { ok: true, data } or { ok: false, code, message, details, status }. */
export async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "include",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    return { ok: false, code: "NETWORK", message: "Can't reach the server. Check that it is running, then try again." };
  }
  let data = null;
  if (res.status !== 204) {
    try { data = await res.json(); } catch { data = null; }
  }
  if (res.ok) return { ok: true, data, status: res.status };
  // No JSON error body from a 5xx: the dev proxy could not reach the server.
  if (res.status >= 500 && !data?.error)
    return { ok: false, status: res.status, code: "NETWORK", message: "Can't reach the server. Check that it is running, then try again." };
  return {
    ok: false,
    status: res.status,
    code: data?.error ?? String(res.status),
    message: data?.message ?? "Something went wrong. Please try again.",
    details: data?.details,
  };
}

const CANCEL_BY = { customer: "customer", salon: "salon_initiated", salon_initiated: "salon_initiated" };

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, initial);
  const { me } = state;
  // What the screens see: bootstrap's customers plus the ones found/added on this visit.
  const db = useMemo(() => {
    const have = new Set(state.db.customers.map((c) => c.id));
    const extra = state.extraCustomers.filter((c) => !have.has(c.id));
    return extra.length ? { ...state.db, customers: [...state.db.customers, ...extra] } : state.db;
  }, [state.db, state.extraCustomers]);

  // The signed-in person as the screens know them (id = seed code, e.g. "O1", "ST2").
  const user = useMemo(() => {
    if (!me) return null;
    const role = ROLE_UI[me.role];
    const row = db.users.find((u) => u.id === me.user.display_name) ?? db.users.find((u) => u.email && u.email === me.user.email);
    return {
      ...(row ?? {}),
      id: row?.id ?? me.user.display_name,
      org: db.orgs[0]?.id ?? row?.org,
      role,
      label: row?.label ?? LABEL[me.role],
      email: me.user.email,
      branches: me.role === "owner" ? "all" : me.branch_ids,
    };
  }, [me, db]);
  const org = user ? db.orgs.find((o) => o.id === user.org) ?? { name: me.org_name } : null;

  const loadAll = useCallback(async (meAnswer) => {
    const r = await request("GET", "/bootstrap");
    if (!r.ok) {
      if (r.status === 401) dispatch({ type: "signedOut" });
      return r;
    }
    const { now, ...rest } = r.data;
    setRuleClock(now);
    dispatch({ type: "loaded", db: { ...EMPTY_DB, ...rest, breaks: rest.breaks ?? [], photos: rest.photos ?? [] }, now: { date: now.date, time: now.time }, me: meAnswer });
    return r;
  }, []);

  // On page load: restore an existing session (GET /api/auth/me).
  useEffect(() => {
    let live = true;
    (async () => {
      const r = await request("GET", "/auth/me");
      if (!live) return;
      if (!r.ok) return dispatch({ type: "signedOut" });
      if (r.data.must_change_password) return dispatch({ type: "mustChangePassword", me: r.data });
      const b = await loadAll(r.data);
      if (live && !b.ok && b.status !== 401) dispatch({ type: "signedOut" });
    })();
    return () => { live = false; };
  }, [loadAll]);

  const api = useMemo(() => {
    const notify = (text, tone = "ok") => dispatch({ type: "toast", toast: { text, tone } });
    const orgId = db.orgs[0]?.id;
    // Server customer ({ id, display_name, phone }) -> the shape the screens use.
    const rememberCustomer = (c) => {
      const customer = {
        id: c.id, org: orgId, name: c.display_name ?? c.name, phone: normalisePhone(c.phone ?? "") ?? c.phone ?? null,
        createdVia: c.createdVia ?? "Found by phone", photoConsent: false, note: null, gender: c.gender ?? null,
      };
      dispatch({ type: "rememberCustomer", customer });
      return customer;
    };
    // Run a change, then reload what the screens show. Returns the change's result.
    const change = async (method, path, body) => {
      const r = await request(method, path, body);
      if (r.status === 401) { dispatch({ type: "signedOut" }); return r; }
      if (r.ok) await loadAll();
      return r;
    };

    return {
      async login(email, password) {
        const r = await request("POST", "/auth/login", { email, password });
        if (!r.ok) return r;
        if (r.data.must_change_password) {
          dispatch({ type: "mustChangePassword", me: r.data });
          return { ok: true, role: ROLE_UI[r.data.role], mustChangePassword: true };
        }
        const b = await loadAll(r.data);
        return b.ok ? { ok: true, role: ROLE_UI[r.data.role] } : b;
      },
      // M10: choose your own password (forced after the owner adds you; allowed any time)
      async changePassword(currentPassword, newPassword) {
        const r = await request("POST", "/auth/change-password", { current_password: currentPassword, new_password: newPassword });
        if (r.status === 401) { dispatch({ type: "signedOut" }); return r; }
        if (!r.ok) return r;
        const b = await loadAll(r.data);
        return b.ok ? { ok: true, role: ROLE_UI[r.data.role] } : b;
      },
      async logout() {
        await request("POST", "/auth/logout", {});
        dispatch({ type: "signedOut" });
      },
      reload: () => loadAll(),
      setBranch: (branchId) => dispatch({ type: "branch", branchId }),
      dismissToast: (id) => dispatch({ type: "untoast", id }),
      notify,

      // Front-desk booking (PRD §9.2 checks run on the server).
      async book(req) {
        const r = await change("POST", "/appointments", {
          branch_id: req.branch, stylist_id: req.stylist, customer_id: req.customer,
          service_id: req.service, local_date: req.date, local_time: req.start,
        });
        return r.ok ? { ok: true, appt: { id: r.data.id } } : r;
      },

      // Cancel / no-show / complete (PRD §8, D2)
      async setState(apptId, action, extra = {}) {
        const id = encodeURIComponent(apptId);
        if (action === "cancel") {
          const body = { reason: CANCEL_BY[extra.by] ?? "customer" };
          if (extra.note) body.note = extra.note;
          return change("POST", `/appointments/${id}/cancel`, body);
        }
        const path = { no_show: "no-show", complete: "complete" }[action];
        return change("POST", `/appointments/${id}/${path}`, {});
      },

      // Reschedule = old row becomes `rescheduled`, a new `booked` row is created (same branch only).
      async move(apptId, to, reason, note) {
        const body = { stylist_id: to.stylist, local_date: to.date, local_time: to.start, reason: CANCEL_BY[reason] ?? reason };
        if (note?.trim()) body.note = note.trim();
        const r = await change("POST", `/appointments/${encodeURIComponent(apptId)}/reschedule`, body);
        return r.ok ? { ok: true, id: r.data?.new?.id } : r;
      },

      rememberCustomer,
      // POST /api/customers/lookup — only for a complete number (see components/useCustomerLookup.js).
      async lookupCustomer(phone) {
        const r = await request("POST", "/customers/lookup", { phone });
        if (r.status === 401) { dispatch({ type: "signedOut" }); return r; }
        if (!r.ok) return r;
        return r.data?.found ? { ok: true, found: true, customer: r.data.customer } : { ok: true, found: false };
      },

      async history(apptId) {
        return request("GET", `/appointments/${encodeURIComponent(apptId)}/history`);
      },
      // 019 (PAY-1): customers pay after the visit. GET asks Razorpay about an open link (the laptop gets no webhooks).
      async payment(apptId) {
        return request("GET", `/appointments/${encodeURIComponent(apptId)}/payment`);
      },
      async paymentLink(apptId, amount) {
        return change("POST", `/appointments/${encodeURIComponent(apptId)}/payment/link`, amount == null ? {} : { amount });
      },
      async sendPaymentLink(apptId) {
        return change("POST", `/appointments/${encodeURIComponent(apptId)}/payment/send`, {});
      },
      async markPaid(apptId, method, amount) {
        return change("POST", `/appointments/${encodeURIComponent(apptId)}/payment/mark`, amount == null ? { method } : { method, amount });
      },
      async undoPayment(apptId, reason) {
        return change("POST", `/appointments/${encodeURIComponent(apptId)}/payment/undo`, { reason });
      },

      async addCustomer({ name, phone, via, branch, gender }) {
        // Friendly early messages; the server checks the same things again.
        const e164 = normalisePhone(phone);
        if (!name?.trim() || !e164) return { ok: false, code: "VALIDATION_FAILED", message: "Enter a name and a 10-digit phone number." };
        if (!isFakePhone(e164)) return { ok: false, code: "VALIDATION_FAILED", message: "Please use a test number (90000 00xxx). Tap “Use a test number” to fill one in." };
        const body = { display_name: name.trim(), phone: e164 };
        if (via) body.created_via = via.slice(0, 60);
        if (branch) body.branch_id = branch; // the branch that adds them keeps seeing them after a refresh
        if (!gender) return { ok: false, code: "VALIDATION_FAILED", message: "Choose Man, Woman or Other." };
        body.gender = gender;   // Man / Woman / Other (men / women / all): which services the desk and WhatsApp show
        const r = await change("POST", "/customers", body);
        if (!r.ok) {
          if (r.code === "DUPLICATE_PHONE" && r.details?.existing_customer_id) {
            // The number already belongs to someone: put them on screen so they can be picked.
            const existing = rememberCustomer({ id: r.details.existing_customer_id, display_name: r.details.existing_name, phone: e164 });
            return { ...r, existing };
          }
          return r;
        }
        // A new customer has no booking yet, so bootstrap won't send them to branch staff: keep them locally.
        const customer = rememberCustomer({ id: r.data.id, display_name: name.trim(), phone: e164, createdVia: via ?? "Front desk", gender });
        return { ok: true, customer };
      },

      /** Men / Women / All for a customer (the same field WhatsApp saves). Desk staff only; the server checks again. */
      async saveNote(customerId, text) {
        return change("PUT", `/customers/${encodeURIComponent(customerId)}/note`, { text });
      },

      // 021: erase a customer's personal details on request (owner; general / branch manager). Past visits stay.
      async removeCustomer(customerId, reason) {
        return change("POST", `/customers/${encodeURIComponent(customerId)}/remove`, { reason });
      },

      async addClosure({ branch, from, to, label }) {
        if (!from || !to || to < from || !label?.trim()) return { ok: false, code: "VALIDATION_FAILED", message: "Enter a label and a valid date range." };
        const r = await change("POST", `/branches/${encodeURIComponent(branch)}/closures`, { name: label.trim(), start_date: from, end_date: to });
        return r.ok ? { ok: true, affected: r.data?.affected_bookings ?? 0 } : r;
      },
      async removeClosure(id) {
        return change("POST", `/closures/${encodeURIComponent(id)}/withdraw`, {});
      },
      async addAbsence({ stylist, date, reason }) {
        if (!stylist || !date || !reason?.trim()) return { ok: false, code: "VALIDATION_FAILED", message: "Choose a stylist, a date and a reason." };
        const r = await change("POST", "/absences", { stylist_id: stylist, start_date: date, end_date: date, reason: reason.trim() });
        if (!r.ok && r.code === "VALIDATION_FAILED" && r.details?.rule === "already recorded")
          return { ...r, message: "That absence is already recorded." };
        return r;
      },
      // BRK-1: a stylist reports a break in advance (POST /api/breaks). The answer says the day's total
      // break minutes, whether that is over the 90-minute flag, and how many bookings overlap it.
      async addBreak({ branch, date, start, minutes }) {
        if (!branch || !date || !start || !minutes) return { ok: false, code: "VALIDATION_FAILED", message: "Choose a date, a start time and a length." };
        const r = await change("POST", "/breaks", { branch_id: branch, local_date: date, local_time: start, minutes: Number(minutes) });
        if (!r.ok) return r;
        return { ok: true, id: r.data?.id, minutesToday: r.data?.minutes_today, overLimit: !!r.data?.over_limit, affected: r.data?.affected_bookings ?? 0 };
      },
      // PHO-1: upload the RAW image bytes (not JSON), with the image's own Content-Type.
      async uploadPhoto(apptId, file, { consentInPerson = false } = {}) {
        let res;
        try {
          // consent=in_person: the stylist confirmed the customer agreed face to face (2026-11-24); the server records it.
          const q = consentInPerson ? "?consent=in_person" : "";
          res = await fetch(`/api/appointments/${encodeURIComponent(apptId)}/photos${q}`, {
            method: "POST", credentials: "include", headers: { "Content-Type": file.type }, body: file,
          });
        } catch {
          return { ok: false, code: "NETWORK", message: "Can't reach the server. Check that it is running, then try again." };
        }
        let data = null;
        try { data = await res.json(); } catch { data = null; }
        if (res.status === 401) { dispatch({ type: "signedOut" }); return { ok: false, status: 401, code: "401", message: "Please sign in." }; }
        if (!res.ok) return { ok: false, status: res.status, code: data?.error ?? String(res.status), message: data?.message, details: data?.details };
        await loadAll();
        return { ok: true, id: data?.id };
      },
      async withdrawPhoto(id) {
        const r = await change("POST", `/photos/${encodeURIComponent(id)}/withdraw`, {});
        if (r.ok) forgetPhoto(id);
        return r;
      },
      async withdrawBreak(id) {
        return change("POST", `/breaks/${encodeURIComponent(id)}/withdraw`, {});
      },
      async removeAbsence(id) {
        return change("POST", `/absences/${encodeURIComponent(id)}/withdraw`, {});
      },
      async toggleService(id) {
        const s = db.services.find((x) => x.id === id);
        return change("PUT", `/services/${encodeURIComponent(id)}`, { bookable_on_whatsapp: !s?.whatsapp });
      },
      // SVC-1 / STF-1 (owner only): services and staff
      async addService(body) {
        return change("POST", "/services", body);
      },
      async updateService(id, body) {
        return change("PUT", `/services/${encodeURIComponent(id)}`, body);
      },
      async updateStaff(id, body) {
        return change("PUT", `/staff/${encodeURIComponent(id)}`, body);
      },
      // BM-2: a salon-wide service offered or not at one branch (owner, or that branch's manager)
      async setServiceOffered(branchId, serviceId, offered) {
        return change("PUT", `/branches/${encodeURIComponent(branchId)}/services/${encodeURIComponent(serviceId)}`, { offered });
      },
      // D13-G (owner only): the branch's Google review link, sent in the after-visit WhatsApp thank-you; null clears it
      async setReviewLink(branchId, url) {
        return change("PUT", `/branches/${encodeURIComponent(branchId)}/review-link`, { url });
      },
      // 016: the branch's map point and the km it serves (nearest branch on WhatsApp)
      async setBranchMap(branchId, { lat, lng, rangeKm }) {
        return change("PUT", `/branches/${encodeURIComponent(branchId)}/map`, { lat, lng, range_km: rangeKm });
      },
      // STF-2: returns { id, name, temporary_password } once; the screen shows it to the owner, never stores it
      /** 017: owner only — may this manager / receptionist use WhatsApp chats? (the server checks again) */
      async setChatAccess(staffId, on) {
        return change("PUT", `/staff/${encodeURIComponent(staffId)}/chat-access`, { on });
      },
      async addStaff(body) {
        return change("POST", "/staff", body);
      },
      async weeklySummary(weekStart) {
        return request("GET", `/summary/weekly?week_start=${encodeURIComponent(weekStart)}`);
      },
      setTimeFmt: (value) => dispatch({ type: "timeFmt", value }),
    };
  }, [db, loadAll]);

  const value = {
    ...state,
    db, // bootstrap's customers + ones found by phone / added on this visit (state.db alone misses them)
    user,
    org,
    api,
    mustChangePassword: !!me?.must_change_password,
    now: state.now,
    t: (hhmm) => fmtT(hhmm, state.timeFmt), // a time in the chosen format
    tBoth: (hhmm) => fmtBoth(hhmm, state.timeFmt), // both formats, for time pickers
    nowStamp: state.now.date ? stamp(state.now.date, state.now.time) : 0,
    // Branches the signed-in user may open: the server only sends those (PRD §6 deny-by-default)
    myBranches: user ? db.branches.filter((b) => b.org === user.org && (user.branches === "all" || user.branches.includes(b.id))) : [],
    stylistsAt: (b) => stylistsAt(db, b),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
