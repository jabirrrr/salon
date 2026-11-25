import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, ImageOff, X } from "lucide-react";
import { photoUrl } from "../lib/photoCache.js";

// Full-screen style photo viewer (PHO-1: photos have no public address; each one is fetched with the session cookie).
//   <PhotoViewer photos={[{ id, ... }]} index={0} title="Style photos" caption={(p, i) => "..."} onClose={...} />
// More than one photo: arrows, swipe left/right, keyboard arrows, dots. One photo: just the picture. Escape or a tap
// outside the picture closes it, and focus goes back to where it was.
const SWIPE_PX = 50;

function Picture({ id, alt }) {
  const [url, setUrl] = useState(undefined);   // undefined = loading, null = failed
  useEffect(() => {
    let live = true;
    setUrl(undefined);
    photoUrl(id).then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
  }, [id]);
  if (url) return <img src={url} alt={alt} draggable={false} className="max-h-[72vh] max-w-full select-none rounded-2xl object-contain shadow-2xl" />;
  return (
    <div className="grid h-64 w-64 max-w-full place-items-center rounded-2xl bg-white/10 text-white/80">
      {url === null
        ? <span className="flex flex-col items-center gap-2 text-sm"><ImageOff size={28} aria-hidden="true" /> Photo could not be loaded</span>
        : <span className="h-3 w-3 animate-pulse rounded-full bg-white/70" aria-label="Loading photo" />}
    </div>
  );
}

export default function PhotoViewer({ photos, index = 0, title = "Style photos", caption, onClose }) {
  const [i, setI] = useState(Math.min(Math.max(index, 0), photos.length - 1));
  const [dir, setDir] = useState(0);            // 1 = came from the right, -1 = from the left (for the slide-in)
  const many = photos.length > 1;
  const start = useRef(null);
  const closeBtn = useRef(null);

  const go = useCallback((to) => {
    if (!many) return;
    const next = (to + photos.length) % photos.length;
    setDir(to > i || (i === photos.length - 1 && next === 0) ? 1 : -1);
    setI(next);
  }, [i, many, photos.length]);

  // Keyboard, focus and page scroll
  useEffect(() => {
    const before = document.activeElement;
    closeBtn.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; if (before?.isConnected) before.focus?.({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const k = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      else if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [i, go, onClose]);

  // Warm the neighbours so the next swipe is instant
  useEffect(() => {
    if (!many) return;
    photoUrl(photos[(i + 1) % photos.length].id);
    photoUrl(photos[(i - 1 + photos.length) % photos.length].id);
  }, [i, many, photos]);

  // If the photo being viewed is removed elsewhere, step back inside the list
  useEffect(() => { if (!photos.length) onClose(); else if (i > photos.length - 1) setI(photos.length - 1); }, [photos.length, i, onClose]);
  if (!photos.length) return null;
  const p = photos[Math.min(i, photos.length - 1)];

  const onDown = (e) => { start.current = { x: e.clientX, y: e.clientY }; };
  const onUp = (e) => {
    const s = start.current;
    start.current = null;
    if (!s || !many) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? i + 1 : i - 1);
  };

  const arrow = "focus-ring absolute top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/30 sm:h-12 sm:w-12";

  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col bg-black/90" role="dialog" aria-modal="true" aria-label={title} onMouseDown={onClose}>
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white" onMouseDown={(e) => e.stopPropagation()}>
        <div className="min-w-0" aria-live="polite">
          <div className="truncate text-sm font-medium">{caption ? caption(p, i) : title}</div>
          {many && <div className="text-xs text-white/70">Photo {i + 1} of {photos.length}</div>}
        </div>
        <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close photo"
          className="focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 transition hover:bg-white/30">
          <X size={18} />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-2 sm:px-16" style={{ touchAction: "pan-y" }}
        onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { start.current = null; }}>
        {many && (
          <button type="button" onClick={(e) => { e.stopPropagation(); go(i - 1); }} onMouseDown={(e) => e.stopPropagation()} aria-label="Previous photo" className={`${arrow} left-2 sm:left-4`}>
            <ChevronLeft size={22} />
          </button>
        )}
        <div key={p.id} className={`flex max-h-full max-w-full items-center justify-center ${dir > 0 ? "photo-from-right" : dir < 0 ? "photo-from-left" : "rise"}`} onMouseDown={(e) => e.stopPropagation()}>
          <Picture id={p.id} alt={`${title}, photo ${i + 1} of ${photos.length}`} />
        </div>
        {many && (
          <button type="button" onClick={(e) => { e.stopPropagation(); go(i + 1); }} onMouseDown={(e) => e.stopPropagation()} aria-label="Next photo" className={`${arrow} right-2 sm:right-4`}>
            <ChevronRight size={22} />
          </button>
        )}
      </div>

      {many && (
        <div className="flex justify-center gap-2 pb-5 pt-2" onMouseDown={(e) => e.stopPropagation()} role="group" aria-label="Choose a photo">
          {photos.map((x, n) => (
            <button key={x.id} type="button" onClick={() => go(n)} aria-label={`Photo ${n + 1}`} aria-current={n === i}
              className={`focus-ring h-2 rounded-full transition-all ${n === i ? "w-6 bg-white" : "w-2 bg-white/40 hover:bg-white/70"}`} />
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
