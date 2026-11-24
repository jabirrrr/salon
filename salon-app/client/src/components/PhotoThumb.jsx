import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { photoUrl } from "../lib/photoCache.js";

// One style photo, loaded with the session cookie and shown through a Blob URL (no public address, PHO-1).
export default function PhotoThumb({ id, alt, className = "h-16 w-16", onClick, large = false }) {
  const [url, setUrl] = useState(undefined); // undefined = loading, null = failed
  useEffect(() => {
    let live = true;
    photoUrl(id).then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
  }, [id]);

  const inner = url ? (
    <img src={url} alt={alt} className={large ? "mx-auto max-h-[70vh] w-auto max-w-full object-contain" : "h-full w-full object-cover"} />
  ) : (
    <span className="grid h-full w-full place-items-center text-muted">
      {url === null ? <ImageOff size={16} aria-label="Photo could not be loaded" /> : <span className="h-3 w-3 animate-pulse rounded-full bg-line" aria-label="Loading photo" />}
    </span>
  );
  const cls = `block shrink-0 overflow-hidden rounded-xl bg-panel ${className}`;
  return onClick ? <button type="button" onClick={onClick} className={`focus-ring ${cls}`} aria-label={`Open ${alt}`}>{inner}</button> : <span className={cls}>{inner}</span>;
}
