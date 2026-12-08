import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bot, CalendarCheck, ChevronDown, ExternalLink, Eye, List, MapPin, MessageCircle, RotateCcw, Send, ShieldCheck, Star, Trash2 } from "lucide-react";
import { BubblesSkel } from "../components/Skeleton.jsx";
import Shell from "../components/Shell.jsx";
import { request, useStore } from "../store.jsx";
import { fmtDate } from "../lib/time.js";
import { Avatar, Button, ErrorNote } from "../components/ui.jsx";

// WhatsApp demo (developer decision 2026-12-02). A pretend phone answered by the REAL bot on the server: same steps,
// branch finder and booking rules as WhatsApp. Nothing is sent to WhatsApp or any phone (three reserved fake numbers).
// Bookings it makes are real but tagged "Demo"; "Clear demo data" removes only demo records. Owner and branch managers.
// Staff replies from "WhatsApp chats" show up here (the page asks again every 4 seconds).
const POLL_MS = 4000;
const CUSTOMERS = [1, 2, 3];
const STATUS = {
  bot: "The bot is answering",
  person: (who) => `${who ?? "Staff"} took over: the bot is quiet`,
  waiting: "Asked for a person: waiting for staff",
};

function useClock() {
  const { t } = useStore();
  return (iso) => t(new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }));
}

export default function WhatsAppDemo() {
  const { db, user, org, api, t } = useStore();
  const clock = useClock();
  const [n, setN] = useState(1);
  const [st, setSt] = useState(null);
  const [error, setError] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const boxRef = useRef(null);
  const bookingsSeen = useRef(null);

  // QA 2026-12-04: switching demo customers must never show the previous customer's chat. Every answer is checked
  // against the customer on screen now (a late answer for the old one is dropped), and `api` is read through a ref
  // so a data reload doesn't restart the loading below (that caused flicker).
  const shown = useRef(n);
  shown.current = n;
  const apiRef = useRef(api);
  apiRef.current = api;
  const apply = useCallback((r) => {
    if (r.ok && String(r.data?.customer?.n) !== String(shown.current)) return false;   // an answer for another customer
    if (!r.ok) { setError(r); return false; }
    setError(null); setSt(r.data);
    // a new or changed booking: refresh the screens (day view, customers) so it shows there too
    const sig = r.data.bookings.map((b) => b.id + b.state).join();
    if (bookingsSeen.current !== null && bookingsSeen.current !== sig) apiRef.current.reload();
    bookingsSeen.current = sig;
    return true;
  }, []);

  const load = useCallback(async () => apply(await request("GET", `/whatsapp-demo/${n}`)), [n, apply]);
  useEffect(() => {
    setSt(null); bookingsSeen.current = null; setListOpen(false);
    load();
    const id = setInterval(() => { if (document.visibilityState === "visible") load(); }, POLL_MS);
    return () => clearInterval(id);
  }, [load]);
  useEffect(() => { if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight; }, [st?.messages.length]);

  const post = async (path, body) => {
    if (busy) return false;
    setBusy(true); setPinOpen(false); setListOpen(false);
    const r = await request("POST", path, body ?? {});
    setBusy(false);
    return r;
  };
  const send = async (body) => { const r = await post(`/whatsapp-demo/${n}/send`, body); return r && apply(r); };
  const sendText = async (e) => {
    e.preventDefault();
    const msg = text.trim();
    if (msg && await send({ text: msg })) setText("");
  };
  // Demo only: mark the next booking as done now, so the after-visit rating questions show on this phone
  const finishVisit = async () => {
    const r = await post(`/whatsapp-demo/${n}/finish-visit`);
    if (r && apply(r)) api.notify("Visit marked as done. The customer is asked to rate their stylist.");
  };
  const restart = async () => { const r = await post(`/whatsapp-demo/${n}/restart`); if (r && apply(r)) api.notify("Chat started again. Bookings stay until you clear the demo data."); };
  const clear = async () => {
    const r = await post("/whatsapp-demo-clear");
    setConfirmClear(false);
    if (!r) return;
    if (!r.ok) { setError(r); return; }
    const x = r.data.removed;
    api.notify(`Demo data cleared: ${x.customers} customer${x.customers === 1 ? "" : "s"}, ${x.bookings} booking${x.bookings === 1 ? "" : "s"}, ${x.chats} chat${x.chats === 1 ? "" : "s"}`);
    bookingsSeen.current = null;
    await load(); api.reload();
  };

  const spots = db.branches.filter((b) => b.lat != null && b.lng != null);
  const msgs = st?.messages ?? [];
  const lastChoices = msgs.find((m) => m.active)?.choices ?? null;
  const who = (k) => st?.customer.n === k ? (st.customer.name ?? `Demo customer ${k}`) : `Demo customer ${k}`;
  const chat = st?.chat;
  const branchOfChat = chat?.branch;
  const canSeeChats = user.role === "owner" || user.chatAccess !== false;

  return (
    <Shell title="WhatsApp demo" subtitle="A pretend customer chats with the real bot. Nothing is sent to WhatsApp or any phone." showBranch={false}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        {/* The pretend phone */}
        <div className="mx-auto w-full max-w-[380px]">
          {/* phones: one row that scrolls sideways (py-2 keeps the 44px tap areas inside the scroller), so the chat gets the height */}
          <div className="no-scrollbar -mt-2 mb-1 flex gap-2 overflow-x-auto px-px py-2 md:mt-0 md:mb-3 md:flex-wrap md:overflow-visible md:p-0" role="group" aria-label="Pretend customer">
            {CUSTOMERS.map((k) => (
              <button key={k} onClick={() => setN(k)} aria-pressed={n === k}
                className={`focus-ring flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-xs touch-hit ${n === k ? "bg-accent text-white" : "bg-surface ring-1 ring-line"}`}>
                <Avatar name={`Demo ${k}`} size="xs" /> {n === k ? who(k) : `Demo customer ${k}`}
              </button>
            ))}
          </div>

          {/* The phone frame (bezel) only on tablets and up: on a phone the chat is the screen */}
          <div className="overflow-hidden rounded-2xl bg-[#efe7dd] shadow-xs md:rounded-[2rem] md:border-[6px] md:border-ink md:shadow-xl">
            <div className="flex items-center gap-3 bg-success-solid px-4 py-3 text-white">
              <Avatar name={org?.name ?? "Salon"} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{org?.name ?? "Salon"}</div>
                <div className="truncate text-[11px] opacity-80">Demo · {chat ? (chat.status === "person" ? `${chat.handledBy ?? "Staff"} is replying` : "bot") : "say Hi to start"}</div>
              </div>
              <button onClick={restart} disabled={busy} title="Start this chat again" aria-label="Start this chat again" className="focus-ring rounded-full p-1.5 opacity-80 hover:opacity-100 touch-hit">
                <RotateCcw size={16} />
              </button>
            </div>

            {/* Fixed-height screen: the list and location sheets slide up OVER the chat, so the phone never grows.
                Phones: the screen's height less what sits above the chat (top bar, page title, customers, chat header)
                and below it (message box, bottom bar, safe area), so the message box shows above the bottom bar. */}
            <div className="relative h-[max(16rem,calc(100dvh_-_26.25rem_-_max(.5rem,env(safe-area-inset-bottom))))] overflow-hidden md:h-[440px]">
            <ol ref={boxRef} className="scroll-thin h-full space-y-2 overflow-y-auto p-3" aria-label="Demo chat" aria-live="polite">
              {st && !msgs.length && (
                <li className="mx-auto mt-24 max-w-[240px] rounded-xl bg-white/80 p-3 text-center text-xs text-muted">
                  Type <b>Hi</b> as {who(n)} to start, just like a customer on WhatsApp.
                  <div className="mt-2"><Button size="xs" onClick={() => send({ text: "Hi" })} disabled={busy}>Say Hi</Button></div>
                </li>
              )}
              {!st && !error && <li role="status"><span className="sr-only">Loading the chat…</span><BubblesSkel /></li>}
              {msgs.map((m) => {
                const out = m.from === "customer";
                const body = m.choices ? m.choices.body : m.text;
                return (
                  <li key={m.id} className={`flex ${out ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[82%] rounded-2xl px-3 py-2 text-sm shadow-sm ${out ? "rounded-br-sm bg-[#d9fdd3]" : "rounded-bl-sm bg-white"}`}>
                      {m.from === "staff" && <div className="mb-0.5 text-xs font-medium text-accent">{m.by} (staff)</div>}
                      <span className="whitespace-pre-line break-words">{body}</span>
                      <div className="mt-0.5 text-right text-[11px] text-muted">{clock(m.at)}</div>
                      {/* reply buttons: 44px high on phones (py-3), as before on wider screens */}
                      {m.choices?.kind === "buttons" && (
                        <div className="-mx-3 -mb-2 mt-1.5 divide-y divide-line border-t border-line">
                          {m.choices.options.map((o) => (
                            <button key={o.id} disabled={busy || !m.active} onClick={() => send({ tap: { id: o.id, label: o.label } })}
                              className="focus-ring block w-full py-3 text-center text-sm font-medium text-[#027eb5] hover:bg-panel disabled:opacity-50 disabled:hover:bg-transparent md:py-2">{o.label}</button>
                          ))}
                        </div>
                      )}
                      {/* a payment link from the desk: one button that opens Razorpay's page (stays tappable, as on WhatsApp) */}
                      {m.choices?.kind === "link" && (
                        <a href={m.choices.url} target="_blank" rel="noreferrer noopener"
                          className="focus-ring -mx-3 -mb-2 mt-1.5 flex w-[calc(100%+1.5rem)] items-center justify-center gap-1.5 border-t border-line py-3 text-sm font-medium text-[#027eb5] hover:bg-panel md:py-2">
                          <ExternalLink size={15} aria-hidden="true" /> {m.choices.label}
                        </a>
                      )}
                      {m.choices?.kind === "list" && (
                        <button disabled={busy || !m.active} onClick={() => setListOpen(true)}
                          className="focus-ring -mx-3 -mb-2 mt-1.5 flex w-[calc(100%+1.5rem)] items-center justify-center gap-1.5 border-t border-line py-3 text-sm font-medium text-[#027eb5] hover:bg-panel disabled:opacity-50 disabled:hover:bg-transparent md:py-2">
                          <List size={15} aria-hidden="true" /> Choose
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* WhatsApp's list sheet */}
            {(pinOpen || (listOpen && lastChoices?.kind === "list")) && (
              <button type="button" aria-label="Close" tabIndex={-1} onClick={() => { setListOpen(false); setPinOpen(false); }}
                className="absolute inset-0 cursor-default bg-ink/30" />
            )}
            {listOpen && lastChoices?.kind === "list" && (
              <div className="absolute inset-x-0 bottom-0 flex max-h-[80%] flex-col rounded-t-2xl bg-white shadow-xl" role="dialog" aria-label="Choose an option">
                <div className="flex items-center justify-between px-4 py-2 text-xs font-medium text-muted">
                  Options <button onClick={() => setListOpen(false)} className="focus-ring touch-hit rounded p-1.5" aria-label="Close the list"><ChevronDown size={16} /></button>
                </div>
                <ul className="scroll-thin min-h-0 flex-1 divide-y divide-line overflow-y-auto">
                  {lastChoices.options.map((o) => (
                    <li key={o.id}>
                      <button disabled={busy} onClick={() => send({ tap: { id: o.id, label: o.label } })} className="focus-ring block w-full px-4 py-3 text-left hover:bg-panel md:py-2.5">
                        <div className="text-sm">{o.label}</div>
                        {o.detail && <div className="text-xs text-muted">{o.detail}</div>}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Location pin: pretend the customer stands near a branch, or far away */}
            {pinOpen && (
              <div className="scroll-thin absolute inset-x-0 bottom-0 max-h-[80%] overflow-y-auto rounded-t-2xl bg-white p-2 shadow-xl" role="menu" aria-label="Send a location">
                <div className="px-2 pb-1 text-xs text-muted">Send a location as if the customer is standing…</div>
                {spots.map((b) => (
                  <button key={b.id} role="menuitem" disabled={busy} onClick={() => send({ location: { lat: b.lat + 0.004, lng: b.lng + 0.003 } })}
                    className="focus-ring block w-full rounded-lg px-2 py-3 text-left text-sm hover:bg-panel md:py-2">near {b.name}</button>
                ))}
                <button role="menuitem" disabled={busy} onClick={() => send({ location: { lat: 12.6, lng: 79.9 } })}
                  className="focus-ring block w-full rounded-lg px-2 py-3 text-left text-sm hover:bg-panel md:py-2">far from every branch (about 40 km away)</button>
                {!spots.length && <div className="px-2 py-1 text-xs text-muted">No branch has a map point yet (Hours & closures → Map).</div>}
              </div>
            )}
            </div>

            {/* phones: a 44px message box (16px text, so the phone doesn't zoom in) in the same 56px bar */}
            <form onSubmit={sendText} className="flex items-center gap-2 bg-[#f6f1ea] p-1.5 md:p-2.5">
              <button type="button" onClick={() => setPinOpen((x) => !x)} aria-expanded={pinOpen} aria-label="Send a location" title="Send a location"
                className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-white touch-hit"><MapPin size={18} /></button>
              <label className="sr-only" htmlFor="demo-text">Message as {who(n)}</label>
              <input id="demo-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Message" autoComplete="off"
                className="h-11 min-w-0 flex-1 rounded-full bg-white px-4 text-base outline-none focus:ring-2 focus:ring-success md:h-auto md:py-2 md:text-sm" />
              <button disabled={busy || !text.trim()} className="focus-ring touch-hit grid h-9 w-9 shrink-0 place-items-center rounded-full bg-success-solid text-white disabled:opacity-50" aria-label="Send">
                <Send size={15} />
              </button>
            </form>
          </div>
          <div className="mt-2"><ErrorNote result={error} /></div>
        </div>

        {/* What happened in the salon */}
        <div className="min-w-0 space-y-4">
          <section className="card card-pad">
            <h2 className="mb-3 flex items-center gap-2 font-medium"><Eye size={16} aria-hidden="true" /> What happened in the salon</h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted">The chat</dt>
                <dd className="mt-0.5 flex items-center gap-1.5">
                  {chat ? <><Bot size={14} aria-hidden="true" className="text-muted" /> {chat.status === "person" ? STATUS.person(chat.handledBy) : STATUS[chat.status]}</> : "No chat yet"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Who sees it in WhatsApp chats</dt>
                <dd className="mt-0.5">
                  {!chat ? "—" : branchOfChat
                    ? <><b className="font-medium">{branchOfChat}</b> staff and the owner. Other branches don't see it.</>
                    : "Every branch, until the customer picks one."}
                  {chat && canSeeChats && <> <Link to="/chats" className="touch-hit -my-1.5 inline-block py-1.5 text-accent underline-offset-2 hover:underline">Open WhatsApp chats</Link></>}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Customer</dt>
                <dd className="mt-0.5">{st?.customer.name ? <>{st.customer.name} <span className="text-muted">(new customer saved, tagged Demo)</span></> : "Not saved yet (the bot asks for a name first)"}</dd>
              </div>
            </dl>
          </section>

          <section className="card card-pad">
            <h2 className="mb-3 flex items-center gap-2 font-medium"><CalendarCheck size={16} aria-hidden="true" /> Bookings from this chat</h2>
            {!st?.bookings.length && <p className="text-sm text-muted">None yet. Book through the chat and it appears here and in the Day view, tagged Demo.</p>}
            {st?.bookings.some((b) => b.state === "booked") && (
              <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 text-accent-ink">See what the customer gets after their visit: thanks, then a stylist rating, then the Google review link.</span>
                <Button size="sm" icon={Star} onClick={finishVisit} disabled={busy}>Finish the visit</Button>
              </div>
            )}
            <ul className="space-y-2">
              {(st?.bookings ?? []).map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-panel px-3 py-2 text-sm">
                  <span className="font-medium">{fmtDate(b.date)} · {t(b.start)}</span>
                  <span className="text-muted">{b.service} with {b.stylist} at {b.branch}</span>
                  <span className="ml-auto text-xs capitalize text-muted">{b.state.replace("_", "-")}</span>
                  <Link to="/day" state={{ date: b.date }} className="touch-hit -my-1.5 inline-block py-1.5 text-xs text-accent underline-offset-2 hover:underline">Day view</Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="card card-pad text-sm">
            <h2 className="mb-2 flex items-center gap-2 font-medium"><MessageCircle size={16} aria-hidden="true" /> Try the whole story</h2>
            <ol className="list-decimal space-y-1 pl-5 text-muted">
              <li>Say Hi, give a name, and pick a branch: tap it, send a location, or type a branch name or a place.</li>
              <li>Book a service and time. It appears in that branch's Day view, tagged Demo.</li>
              <li>In WhatsApp chats, sign in as that branch's staff, tap <b>Take over</b> and reply. The reply shows on this phone.</li>
              <li>Tap <b>Request a change</b> (or type “talk to a person”) to see the chat marked <b>Needs a person</b> for that branch.</li>
              <li>Tap <b>Finish the visit</b> to see the rating questions: stars for the stylist, a comment, then the Google review link.</li>
            </ol>
          </section>

          <section className="flex flex-wrap items-start gap-3 rounded-2xl bg-success-soft p-4 text-sm text-success">
            <ShieldCheck size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              Demo customers use fake numbers that never leave the server. Their bookings and chats are tagged <b>Demo</b>.
              {!confirmClear
                ? <div className="mt-2"><Button size="sm" variant="outline" icon={Trash2} disabled={busy} onClick={() => setConfirmClear(true)}>Clear demo data</Button></div>
                : (
                  <div className="mt-2 rounded-xl bg-surface p-3 text-ink">
                    Delete every demo customer with their bookings and chats? Real customers and bookings are not touched.
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" variant="danger" icon={Trash2} disabled={busy} onClick={clear}>Delete demo data</Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>Cancel</Button>
                    </div>
                  </div>
                )}
            </div>
          </section>
        </div>
      </div>
    </Shell>
  );
}
