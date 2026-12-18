import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Armchair, ArrowUpRight, Eye, EyeOff, LogIn, ShieldCheck, Star, BellRing, CalendarCheck2 } from "lucide-react";
import { useStore } from "../store.jsx";
import { Avatar, ErrorNote, inputCls } from "../components/ui.jsx";
import { USERS } from "../data/seed.js";

const LANDING_URL = import.meta.env.VITE_LANDING_URL || "https://salon-desk-welcome.vercel.app";

// W1 Sign-in. The server checks the email and password (POST /api/auth/login, PRD §5, architecture §2).
// The demo tiles only fill in the email of a fictional demo account; the password is typed by hand.
// One demo tile per role (developer, 2026-11-26; General manager added 2026-12-05, same demo password as the others).
// The other demo accounts (more managers and stylists, and the access-test accounts R-Empty and X-Owner) still
// exist: type their email to sign in as them.
const DEMO = [
  { id: "O1", title: "Owner", note: "All branches" },
  { id: "GM-South", title: "General manager", note: "3 branches" },
  { id: "BM-Central", title: "Branch manager", note: "Chrompet" },
  { id: "R-Central", title: "Receptionist", note: "Chrompet desk" },
  { id: "ST1", title: "Stylist", note: "Chrompet" },
];

export default function SignIn() {
  const { api } = useStore();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const pick = (u) => {
    setEmail(u.email);
    setError(null);
    document.getElementById("signin-password")?.focus();
  };
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) return setError({ message: "Enter your email and password." });
    setBusy(true);
    // The server gives the same message whether the email is unknown or the password is wrong,
    // and 429 after too many tries.
    const r = await api.login(email.trim().toLowerCase(), password);
    setBusy(false);
    if (!r.ok) return setError(r);
    setPassword("");
    nav(r.role === "stylist" ? "/me" : ["owner", "gm", "manager"].includes(r.role) ? "/dashboard" : "/day");
  };

  return (
    <div className="flex min-h-full items-center justify-center p-4 md:p-8">
      <div className="rise grid w-full max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_24px_48px_-24px_rgb(22_22_46/.18)] lg:grid-cols-[1fr_1.05fr]">
        {/* Form */}
        <div className="bg-white p-7 sm:p-10">
          <div className="flex items-center justify-between gap-3">
            <a href={LANDING_URL} className="focus-ring flex items-center gap-3 rounded-xl pr-2 transition-opacity hover:opacity-80" title="Back to Salon Desk overview">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent-secondary text-white">
                <Armchair size={20} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <span className="text-lg font-medium">Salon Desk</span>
            </a>
            <a href={LANDING_URL} className="focus-ring inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-panel hover:text-ink">
              Overview <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>

          <h1 className="mt-10 text-3xl font-medium">Welcome back</h1>
          <p className="mt-1 text-sm text-muted">Sign in to manage bookings across your branches.</p>

          <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
            <label className="block">
              <span className="label mb-1 block font-medium">Email</span>
              <input type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} placeholder="you@salon.example" className={inputCls} />
            </label>
            <label className="block">
              <span className="label mb-1 block font-medium">Password</span>
              <span className="relative block">
                <input id="signin-password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} className={`${inputCls} pr-11`} />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-panel">
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
            </label>
            <ErrorNote result={error && { ok: false, ...error }} />
            <button type="submit" disabled={busy} className="focus-ring flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-3 text-sm font-medium text-white shadow-btn transition hover:bg-accent-hover hover:shadow-btn-hover disabled:opacity-60">
              <LogIn size={16} /> {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <div className="my-7 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> or pick a demo account <span className="h-px flex-1 bg-line" />
          </div>
          {/* 5 tiles with no gaps: phones 1 + 2 + 2 (the owner across the top), tablets one row of 5,
              wide screens 2 + 1 then 3 (the form column is too narrow for 5 across) */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 lg:grid-cols-3">
            {DEMO.map((d, i) => {
              const u = USERS.find((x) => x.id === d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => pick(u)}
                  title={`Fill in ${u.email} (${d.id}), then type the password`}
                  className={`focus-ring flex flex-col items-center gap-1 rounded-2xl bg-panel px-2 py-3 text-center transition-colors hover:bg-panel-hover ${i === 0 ? "col-span-2 sm:col-span-1 lg:col-span-2" : ""}`}
                >
                  <Avatar name={u.name ?? d.id} size="sm" />
                  <span className="text-xs font-medium leading-tight">{d.title}</span>
                  <span className="text-xs leading-tight text-muted">{d.note}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-5 flex items-start gap-2 text-xs text-muted">
            <ShieldCheck size={14} className="mt-px shrink-0 text-accent" />
            Fictional demo data only. A demo tile fills in the email; type the demo password yourself.
          </p>
        </div>

        {/* Preview panel in the reference style (decorative, built from seed data) */}
        <div className="relative hidden overflow-hidden border-l border-line bg-panel p-10 lg:block">
          
          <h2 className="relative max-w-xs text-2xl text-base font-medium leading-snug">Every branch, every chair, one calendar.</h2>
          <p className="relative mt-2 max-w-xs text-sm text-neutral">No double bookings. Walk-ins find the next free stylist in seconds.</p>

          <div className="relative mt-10">
            <div className="card relative w-[85%] p-5">
              <div className="notch"><span><Star size={14} className="fill-warning-solid text-warning-solid" /></span></div>
              <div className="flex items-center gap-3">
                <Avatar name="ST2" size="md" />
                <div>
                  <div className="font-medium">ST2</div>
                  <div className="flex gap-3 text-xs text-muted">
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#4f5bd5]" /> Anna Nagar</span>
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#e07b39]" /> Chrompet</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-2 rounded-2xl bg-panel p-2">
                {[["Ravi", "Thu 14:30", "completed", "Completed"], ["Karthik", "Thu 15:15", "completed", "Completed"], ["Ravi", "Sun 17:00", "booked", "Booked"]].map(([n, t, s, l]) => (
                  <div key={n + t} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs">
                    <span>{n}</span><span className="text-muted">{t}</span>
                    <span className={`pill pill-${s}`}>{l}<span className="pill-badge">45</span></span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card relative z-10 -mt-6 ml-auto w-64 p-4">
              <div className="flex items-center gap-2 text-sm font-medium"><BellRing size={16} className="text-danger" /> Needs action</div>
              <p className="mt-1 text-xs text-muted">2 bookings on Tue 1 Dec — Chrompet closed (Diwali, test label)</p>
            </div>
            <div className="card mt-4 flex w-60 items-center gap-3 p-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-accent"><CalendarCheck2 size={16} /></span>
              <div className="text-xs"><div className="font-medium">Booked on WhatsApp</div><div className="text-muted">Same rules as the front desk</div></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
