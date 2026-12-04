import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Bot, Hand, MessageCircle, Send, Undo2 } from "lucide-react";
import { BubblesSkel, RowsSkel } from "../components/Skeleton.jsx";
import Shell from "../components/Shell.jsx";
import { request, useStore } from "../store.jsx";
import { fmtPhone } from "../lib/time.js";
import { Avatar, Button, DemoTag, Empty, ErrorNote } from "../components/ui.jsx";

// WhatsApp takeover (developer decision 2026-12-01, migration 015). Owner, branch managers and receptionists read the
// salon's WhatsApp chats, take over from the bot, reply, and hand back. The server decides who may open which chat,
// the 24-hour reply window and the 30-minute return to the bot; this page only shows it. It asks again every 5 seconds.
const POLL_MS = 5000;

const STATUS = {
  waiting: { label: "Needs a person", cls: "bg-danger-soft text-danger" },
  person: { label: "Staff replying", cls: "bg-accent-soft text-accent-ink" },
  bot: { label: "Bot", cls: "bg-neutral-soft text-neutral" },
};

/** "18:30" in India time, then the person's 12h/24h choice; earlier days get their date. */
function useWhen() {
  const { t } = useStore();
  return (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    const opts = { timeZone: "Asia/Kolkata" };
    const hhmm = d.toLocaleTimeString("en-GB", { ...opts, hour: "2-digit", minute: "2-digit", hour12: false });
    const day = d.toLocaleDateString("en-GB", { ...opts, day: "numeric", month: "short" });
    const today = new Date().toLocaleDateString("en-GB", { ...opts, day: "numeric", month: "short" });
    return day === today ? t(hhmm) : `${day}, ${t(hhmm)}`;
  };
}

const nameOf = (c) => c.customer ?? fmtPhone(c.phone);
const avatarOf = (c) => c.customer ?? "WhatsApp";   // no initials from a phone number
const preview = (c) => {
  if (!c.last) return "";
  const who = c.last.direction === "in" ? "" : c.last.kind === "staff" ? "Staff: " : "Bot: ";
  return who + (c.last.body ?? "Message deleted after 30 days");
};

export default function Chats() {
  const { db, api } = useStore();
  const when = useWhen();
  const [list, setList] = useState(null);      // null = loading
  const [listError, setListError] = useState(null);
  const [openId, setOpenId] = useState(null);
  const branchName = (id) => db.branches.find((b) => b.id === id)?.name ?? null;

  const loadList = useCallback(async () => {
    const r = await request("GET", "/chats");
    if (r.ok) { setList(r.data.chats); setListError(null); } else setListError(r);
  }, []);
  useEffect(() => {
    loadList();
    const id = setInterval(() => { if (document.visibilityState === "visible") loadList(); }, POLL_MS);
    return () => clearInterval(id);
  }, [loadList]);

  const waiting = (list ?? []).filter((c) => c.status === "waiting").length;

  return (
    <Shell title="WhatsApp chats" showBranch={false}
      subtitle={waiting ? `${waiting} waiting for a person` : "Read the bot's chats and take over when a customer needs a person"}>
      {/* Tablets and up: the panel fills the screen down to the note below it (top bar, title, note and padding:
          15.625rem while the note takes two lines, 14.625rem from 1280px where it fits on one);
          the list and the messages scroll inside it, so the reply box stays in view */}
      <div className="card grid grid-cols-[minmax(0,1fr)] overflow-hidden md:h-[max(28rem,calc(100dvh_-_15.625rem))] md:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] xl:h-[max(28rem,calc(100dvh_-_14.625rem))]">
        {/* Chat list: hidden on phones while a chat is open */}
        <section aria-label="Chats" className={`border-line md:flex md:min-h-0 md:flex-col md:border-r ${openId ? "hidden" : ""}`}>
          {listError && <div className="p-4"><ErrorNote result={listError} /></div>}
          {list === null && !listError && <div className="p-4" role="status"><span className="sr-only">Loading chats…</span><RowsSkel rows={5} action={false} /></div>}
          {list?.length === 0 && (
            <div className="p-4">
              <Empty icon={MessageCircle} title="No WhatsApp chats yet">
                When a customer messages the salon's WhatsApp number, the chat shows here.
              </Empty>
            </div>
          )}
          <ul className="scroll-thin max-h-[70vh] divide-y divide-line overflow-y-auto md:max-h-none md:min-h-0 md:flex-1">
            {(list ?? []).map((c) => (
              <li key={c.id}>
                <button onClick={() => setOpenId(c.id)} aria-current={openId === c.id ? "true" : undefined}
                  className={`focus-ring flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-panel ${openId === c.id ? "bg-panel" : ""}`}>
                  <Avatar name={avatarOf(c)} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="truncate text-sm font-medium">{nameOf(c)}</span>
                      <span className="ml-auto shrink-0 text-xs text-muted">{when(c.lastAt)}</span>
                    </span>
                    <span className="block truncate text-xs text-muted">{preview(c)}</span>
                    <span className="mt-1 flex flex-wrap gap-1.5 text-xs">
                      <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS[c.status]?.cls}`}>
                        {c.status === "person" ? (c.handledByMe ? "You're replying" : `${c.handledBy} replying`) : STATUS[c.status]?.label}
                      </span>
                      {branchName(c.branch) && <span className="rounded-full bg-panel px-2 py-0.5 text-muted">{branchName(c.branch)}</span>}
                      <DemoTag show={c.demo} />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* The open chat */}
        <section aria-label="Conversation" className={`flex min-h-0 min-w-0 flex-col ${openId ? "" : "hidden md:flex"}`}>
          {openId
            ? <Conversation key={openId} id={openId} onBack={() => setOpenId(null)} onChanged={loadList} branchName={branchName} when={when} notify={api.notify} />
            : <div className="grid flex-1 place-items-center p-8 text-center text-sm text-muted">Choose a chat to read it.</div>}
        </section>
      </div>
      <p className="mt-3 text-xs text-muted">
        Customers' messages are kept for 30 days, then their text is deleted. If nobody on staff replies for 30 minutes, the bot answers again.
      </p>
    </Shell>
  );
}

function Conversation({ id, onBack, onChanged, branchName, when, notify }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);         // loading the chat
  const [actionError, setActionError] = useState(null);   // take over / send / hand back: stays until the next action
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const boxRef = useRef(null);
  const lastCount = useRef(0);

  const load = useCallback(async () => {
    const r = await request("GET", `/chats/${encodeURIComponent(id)}`);
    if (r.ok) { setData(r.data); setError(null); } else setError(r);
  }, [id]);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, POLL_MS);
    return () => clearInterval(t);
  }, [load]);
  // keep the newest message in view when one arrives
  useEffect(() => {
    const n = data?.messages.length ?? 0;
    if (n !== lastCount.current && boxRef.current) { lastCount.current = n; boxRef.current.scrollTop = boxRef.current.scrollHeight; }   // only the message box scrolls, not the page
  }, [data]);

  const act = async (path, body, done) => {
    if (busy) return;
    setBusy(true);
    const r = await request("POST", `/chats/${encodeURIComponent(id)}/${path}`, body ?? {});
    setBusy(false);
    if (!r.ok) { setActionError(r); return false; }
    setActionError(null); setData(r.data); onChanged();
    if (done) notify(done);
    return true;
  };
  const send = async (e) => {
    e?.preventDefault();
    const msg = text.trim();
    if (!msg) return;
    if (await act("reply", { text: msg })) setText("");
  };

  if (!data) {
    return (
      <div className="p-4">
        <Button variant="ghost" size="sm" icon={ArrowLeft} className="md:hidden" onClick={onBack}>All chats</Button>
        {error ? <ErrorNote result={error} /> : <div className="mt-2" role="status"><span className="sr-only">Loading the chat…</span><BubblesSkel /></div>}
      </div>
    );
  }
  const c = data.chat;
  const mine = c.status === "person" && c.handledByMe;

  return (
    <>
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <Button variant="ghost" size="sm" icon={ArrowLeft} className="md:hidden" onClick={onBack} aria-label="All chats" />
        <Avatar name={avatarOf(c)} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 truncate text-sm font-medium">{nameOf(c)}<DemoTag show={c.demo} /></div>
          <div className="truncate text-xs text-muted">
            {[c.customer ? fmtPhone(c.phone) : null, branchName(c.branch)].filter(Boolean).map((x) => `${x} · `).join("")}{c.status === "person" ? (mine ? "You're replying" : `${c.handledBy} is replying`) : c.status === "waiting" ? "Asked for a person" : "The bot is answering"}
          </div>
        </div>
        {c.status === "person"
          ? <Button variant="outline" size="sm" icon={Undo2} disabled={busy} onClick={() => act("release", null, `${nameOf(c)}: the bot answers again`)}>Hand back to bot</Button>
          : <Button size="sm" icon={Hand} disabled={busy} onClick={() => act("take", null, `You took over the chat with ${nameOf(c)}`)}>Take over</Button>}
        {c.status === "person" && !mine && (
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => act("take", null, `You took over the chat with ${nameOf(c)}`)}>Take over from {c.handledBy}</Button>
        )}
      </header>

      <ol ref={boxRef} className="scroll-thin flex max-h-[55vh] min-h-[16rem] flex-1 flex-col gap-2 overflow-y-auto bg-panel/50 px-4 py-4 md:max-h-none md:min-h-0" aria-label={`Messages with ${nameOf(c)}`}>
        {data.messages.length === 0 && <li className="text-center text-xs text-muted">No messages kept for this chat.</li>}
        {data.messages.map((m) => {
          const mineSide = m.from !== "customer";
          return (
            <li key={m.id} className={`flex ${mineSide ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-sm ${m.from === "customer" ? "rounded-bl-md bg-surface" : m.from === "staff" ? "rounded-br-md bg-accent text-white" : "rounded-br-md bg-surface ring-1 ring-line"}`}>
                {m.from !== "customer" && (
                  <div className={`mb-0.5 flex items-center gap-1 text-xs font-medium ${m.from === "staff" ? "text-white/80" : "text-muted"}`}>
                    {m.from === "bot" ? <><Bot size={12} aria-hidden="true" /> Bot</> : m.by}
                  </div>
                )}
                {m.text == null
                  ? <span className="italic text-muted">Message deleted after 30 days</span>
                  : <span className="whitespace-pre-line break-words">{m.text}</span>}
                <div className={`mt-0.5 text-right text-[11px] ${m.from === "staff" ? "text-white/70" : "text-muted"}`}>{when(m.at)}</div>
              </div>
            </li>
          );
        })}
      </ol>

      <form onSubmit={send} className="border-t border-line p-3">
        <ErrorNote result={actionError ?? error} />
        {c.canReply ? (
          <>
            <div className="flex items-end gap-2">
              <label className="sr-only" htmlFor={`reply-${id}`}>Reply to {nameOf(c)}</label>
              <textarea id={`reply-${id}`} rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) send(e); }}
                placeholder={`Message ${nameOf(c)}…`}
                className="focus-ring min-h-11 flex-1 resize-none rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
              <Button type="submit" icon={Send} disabled={busy || !text.trim()} aria-label="Send">Send</Button>
            </div>
            {!mine && <p className="mt-1.5 text-xs text-muted">Sending a message takes over the chat: the bot stops answering until you hand it back.</p>}
          </>
        ) : (
          <p className="rounded-xl bg-panel px-3 py-2 text-xs text-muted">
            WhatsApp only allows a typed reply within 24 hours of the customer's last message. Call them on {fmtPhone(c.phone)}, or wait until they message again.
          </p>
        )}
      </form>
    </>
  );
}
