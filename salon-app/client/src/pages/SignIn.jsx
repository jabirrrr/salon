import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, LogIn, Sparkles, ShieldCheck, Star, BellRing, CalendarCheck2 } from "lucide-react";
import { useStore } from "../store.jsx";
import { Avatar, ErrorNote, inputCls } from "../components/ui.jsx";
import { USERS } from "../data/seed.js";

// W1 Sign-in. The server checks the email and password (POST /api/auth/login, PRD §5, architecture §2).
// The demo tiles only fill in the email of a fictional demo account; the password is typed by hand.
const DEMO = [
  { id: "O1", title: "Owner", note: "All branches" },
  { id: "BM-Central", title: "Branch manager", note: "Central" },
  { id: "BM-North", title: "Branch manager", note: "North" },
  { id: "R-Central", title: "Receptionist", note: "Central desk" },
  { id: "ST2", title: "Stylist", note: "Phone page" },
  { id: "ST1", title: "Stylist", note: "Phone page" },
  { id: "R-Empty", title: "No branch yet", note: "Access test" },
  { id: "X-Owner", title: "Other salon", note: "Isolation test" },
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
    nav(r.role === "stylist" ? "/me" : r.role === "owner" || r.role === "manager" ? "/dashboard" : "/day");
  };

  return (
    <div className="flex min-h-full items-center justify-center p-4 md:p-8">
      <div className="rise grid w-full max-w-5xl overflow-hidden rounded-[2rem] bg-white/60 shadow-[0_30px_80px_-30px_rgb(120_70_40/0.35)] backdrop-blur lg:grid-cols-[1fr_1.05fr]">
        {/* Form */}
        <div className="bg-white p-7 sm:p-10">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[#884a39] to-[#c38154] text-white shadow-md">
              <Sparkles size={20} />
            </div>
            <span className="text-lg font-semibold">Salon Desk</span>
          </div>

          <h1 className="mt-10 text-3xl font-semibold">Welcome back</h1>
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
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-white">
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
            </label>
            <ErrorNote result={error && { ok: false, ...error }} />
            <button type="submit" disabled={busy} className="focus-ring flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3 text-sm font-medium text-white transition hover:bg-[#4a2b20] disabled:opacity-60">
              <LogIn size={16} /> {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <div className="my-7 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> or pick a demo account <span className="h-px flex-1 bg-line" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DEMO.map((d) => {
              const u = USERS.find((x) => x.id === d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => pick(u)}
                  title={`Fill in ${u.email} (${d.id}), then type the password`}
                  className="focus-ring flex flex-col items-center gap-1 rounded-2xl bg-panel px-2 py-3 text-center transition hover:-translate-y-0.5 hover:bg-[#f1e2c8] hover:shadow-sm"
                >
                  <Avatar name={d.id} size="sm" />
                  <span className="text-xs font-medium leading-tight">{d.title}</span>
                  <span className="text-[10px] leading-tight text-muted">{d.note}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-5 flex items-start gap-2 text-[11px] text-muted">
            <ShieldCheck size={14} className="mt-px shrink-0 text-accent" />
            Fictional demo data only. A demo tile fills in the email; type the demo password yourself.
          </p>
        </div>

        {/* Preview panel in the reference style (decorative, built from seed data) */}
        <div className="relative hidden overflow-hidden bg-gradient-to-br from-[#e9e5ff] via-[#e3edff] to-[#ffe8f1] p-10 lg:block">
          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/40 blur-2xl" />
          <h2 className="relative max-w-xs text-2xl font-semibold leading-snug">Every branch, every chair, one calendar.</h2>
          <p className="relative mt-2 max-w-xs text-sm text-[#5a4034]">No double bookings. Walk-ins find the next free stylist in seconds.</p>

          <div className="relative mt-10">
            <div className="card relative w-[85%] p-5">
              <div className="notch"><span><Star size={14} className="fill-[#ffc26f] text-[#ffc26f]" /></span></div>
              <div className="flex items-center gap-3">
                <Avatar name="ST2" size="md" />
                <div>
                  <div className="font-semibold">ST2</div>
                  <div className="flex gap-3 text-xs text-muted">
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#c38154]" /> North</span>
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#d4572f]" /> Central</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-1.5 rounded-[1.1rem] bg-panel p-2">
                {[["Ravi", "Thu 14:30", "completed", "Completed"], ["Karthik", "Thu 15:15", "completed", "Completed"], ["Ravi", "Sun 17:00", "booked", "Booked"]].map(([n, t, s, l]) => (
                  <div key={n + t} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-xs">
                    <span>{n}</span><span className="text-muted">{t}</span>
                    <span className={`pill pill-${s}`}>{l}<span className="pill-badge">45</span></span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card relative z-10 -mt-6 ml-auto w-64 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold"><BellRing size={15} className="text-[#d4572f]" /> Needs action</div>
              <p className="mt-1 text-xs text-muted">2 bookings on Tue 1 Dec — Central closed (Diwali, test label)</p>
            </div>
            <div className="card mt-4 flex w-60 items-center gap-3 p-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-accent"><CalendarCheck2 size={16} /></span>
              <div className="text-xs"><div className="font-semibold">Booked on WhatsApp</div><div className="text-muted">Same rules as the front desk</div></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
