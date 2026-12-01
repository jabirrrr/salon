import { useEffect, useState } from "react";
import { request } from "../store.jsx";

// How many WhatsApp chats wait for a person (customer asked for one): the red count on "WhatsApp chats" in the menu.
// Asks the server every 30 seconds while the page is visible. Desk roles only; 0 when it can't tell.
const POLL_MS = 30_000;
export function useChatsWaiting(enabled) {
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      const r = await request("GET", "/chats");
      if (alive && r.ok) setWaiting(r.data.waiting ?? 0);
    };
    load();
    const id = setInterval(load, POLL_MS);
    document.addEventListener("visibilitychange", load);
    return () => { alive = false; clearInterval(id); document.removeEventListener("visibilitychange", load); };
  }, [enabled]);
  return waiting;
}
