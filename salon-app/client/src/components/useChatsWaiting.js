import { useEffect, useState } from "react";
import { request } from "../store.jsx";
import { alertSound, eventMemory, initSound } from "../lib/sound.js";

// How many WhatsApp chats wait for a person (customer asked for one, or chose Request a change): the red count on
// "WhatsApp chats" in the menu. Asks the server every 30 seconds while the page is in front, every minute while the tab
// is in the background (so the desk still hears it). Desk roles with chat access only; 0 when it can't tell.
// A chat that starts waiting plays the urgent sound once (never for the ones already waiting when the page opened).
const POLL_MS = 30_000;
const HIDDEN_POLL_MS = 60_000;
export function useChatsWaiting(enabled) {
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    initSound();
    let alive = true;
    let timer = null;
    const memory = eventMemory();
    const load = async () => {
      const r = await request("GET", "/chats");
      if (!alive || !r.ok) return;
      const list = (r.data.chats ?? []).filter((c) => c.status === "waiting");
      setWaiting(r.data.waiting ?? list.length);
      // remember the waiting chats by id; the same chat asking again later (after a person handed it back) is a new
      // event, so the key is the chat id + when it asked
      if (memory.fresh(list.map((c) => `${c.id}@${c.needsPersonAt ?? ""}`)).length) alertSound("urgent");
    };
    const next = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => { await load(); if (alive) next(); },
        document.visibilityState === "visible" ? POLL_MS : HIDDEN_POLL_MS);
    };
    const vis = () => { if (document.visibilityState === "visible") load(); next(); };
    load();
    next();
    document.addEventListener("visibilitychange", vis);
    return () => { alive = false; clearTimeout(timer); document.removeEventListener("visibilitychange", vis); };
  }, [enabled]);
  return waiting;
}
