import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Armchair, Eye, EyeOff, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { useStore } from "../store.jsx";
import { ErrorNote, inputCls } from "../components/ui.jsx";

// First sign-in after the owner added you (architecture M10): choose your own password before anything else.
// The server refuses every other page until this is done (PASSWORD_CHANGE_REQUIRED).
const MIN = 12;
const MESSAGE = {
  WRONG_PASSWORD: "The temporary password is not correct. Check the one the owner gave you.",
  PASSWORD_TOO_WEAK: `Your new password needs at least ${MIN} characters.`,
  SAME_PASSWORD: "Choose a new password, not the temporary one.",
};

export default function ChangePassword() {
  const { api, me } = useStore();
  const nav = useNavigate();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!current || !next || !again) return setError({ message: "Fill in all three boxes." });
    if (next.length < MIN) return setError({ message: MESSAGE.PASSWORD_TOO_WEAK });
    if (next !== again) return setError({ message: "The two new passwords are different." });
    if (next === current) return setError({ message: MESSAGE.SAME_PASSWORD });
    setBusy(true);
    const r = await api.changePassword(current, next);
    setBusy(false);
    if (!r.ok) return setError({ ...r, message: MESSAGE[r.code] ?? r.message });
    setCurrent(""); setNext(""); setAgain("");
    api.notify("Password saved. Welcome!");
    nav(r.role === "stylist" ? "/me" : ["owner", "gm", "manager"].includes(r.role) ? "/dashboard" : "/day", { replace: true });
  };

  const field = (label, value, set, auto, id) => (
    <label className="block" htmlFor={id}>
      <span className="label mb-1 block font-medium">{label}</span>
      <input id={id} type={show ? "text" : "password"} autoComplete={auto} value={value}
        onChange={(e) => { set(e.target.value); setError(null); }} className={inputCls} />
    </label>
  );

  return (
    <div className="flex min-h-full items-center justify-center p-4 md:p-8">
      <div className="rise w-full max-w-md overflow-hidden rounded-3xl border border-line bg-white p-7 shadow-[0_24px_48px_-24px_rgb(22_22_46/.18)] sm:p-10">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent-secondary text-white">
            <Armchair size={20} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <span className="text-lg font-medium">Salon Desk</span>
        </div>

        <h1 className="mt-8 text-2xl font-medium">Choose your own password</h1>
        <p className="mt-1 text-sm text-muted">
          Welcome{me?.user?.display_name ? `, ${me.user.display_name}` : ""}! You signed in with a temporary password from the owner.
          Choose your own before you start. Only you will know it.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          {field("Temporary password", current, setCurrent, "current-password", "cp-current")}
          {field(`New password (at least ${MIN} characters)`, next, setNext, "new-password", "cp-new")}
          {field("New password again", again, setAgain, "new-password", "cp-again")}
          <button type="button" onClick={() => setShow(!show)} className="focus-ring flex items-center gap-2 rounded-lg px-1 text-xs text-muted hover:text-ink">
            {show ? <EyeOff size={14} /> : <Eye size={14} />} {show ? "Hide passwords" : "Show passwords"}
          </button>
          <ErrorNote result={error && { ok: false, ...error }} />
          <button type="submit" disabled={busy} className="focus-ring flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-3 text-sm font-medium text-white shadow-btn transition hover:bg-accent-hover hover:shadow-btn-hover disabled:opacity-60">
            <KeyRound size={16} /> {busy ? "Saving…" : "Save my password"}
          </button>
        </form>

        <p className="mt-5 flex items-start gap-2 text-xs text-muted">
          <ShieldCheck size={14} className="mt-px shrink-0 text-accent" />
          A short phrase is easy to remember, for example three words with spaces. After saving, you're signed out on any other device.
        </p>
        <button type="button" onClick={api.logout} className="focus-ring mt-4 flex items-center gap-2 rounded-lg px-1 text-xs text-muted hover:text-ink">
          <LogOut size={14} /> Sign out
        </button>
      </div>
    </div>
  );
}
