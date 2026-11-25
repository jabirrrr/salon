import { useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { useStore } from "../../store.jsx";
import { canAddPhoto, checkPhotoFile, photoErrorMessage, photosOf, PHOTO_MAX_PER_BOOKING, PHOTO_NOTE, PHOTO_TYPES } from "../../lib/photos.js";
import PhotoThumb from "../../components/PhotoThumb.jsx";
import PhotoViewer from "../../components/PhotoViewer.jsx";
import { ErrorNote } from "../../components/ui.jsx";

// PHO-1 (demo, sample images only): the stylist adds photos of the FINISHED STYLE to their own booking once it
// has started or is completed, for every customer; with no consent on record the stylist first ticks that the customer agreed face to face (2026-11-24). Max 5 per booking, 2 MB each.
export default function BookingPhotos({ appt }) {
  const { db, user, api, nowStamp } = useStore();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [agreed, setAgreed] = useState(false);
  const [viewing, setViewing] = useState(null);   // index of the photo open in the viewer
  const photos = photosOf(db, appt.id);
  const customer = db.customers.find((x) => x.id === appt.customer);
  const needsAsk = !customer?.photoConsent; // no consent on record yet: the stylist asks face to face first
  const may = canAddPhoto(db, appt, user.id, nowStamp);

  // Not started yet / cancelled etc.: nothing to show
  if (!may.ok && (may.reason === "not_started" || may.reason === "state" || may.reason === "not_mine") && !photos.length) return null;

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be picked again
    setResult(null);
    const c = checkPhotoFile(file);
    if (!c.ok) return setResult(c);
    setBusy(true);
    const r = await api.uploadPhoto(appt.id, file, { consentInPerson: needsAsk && agreed });
    setBusy(false);
    if (!r.ok) return setResult({ ...r, message: photoErrorMessage(r) });
    api.notify("Photo added");
  };
  const remove = async (id) => {
    const r = await api.withdrawPhoto(id);
    api.notify(r.ok ? "Photo removed" : photoErrorMessage(r), r.ok ? "ok" : "error");
  };

  return (
    <div className="mt-2 rounded-xl bg-white px-3 py-2">
      {photos.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2" aria-label="Photos of this booking">
          {photos.map((p, i) => (
            <li key={p.id} className="relative">
              <PhotoThumb id={p.id} alt={`style photo ${i + 1}`} className="h-16 w-16" onClick={() => setViewing(i)} />
              <button onClick={() => remove(p.id)} aria-label={`Remove style photo ${i + 1}`}
                className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white text-muted shadow ring-1 ring-line hover:text-danger">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {may.ok ? (
        <>
          {needsAsk && (
            <label className="mb-2 flex items-start gap-2 text-xs">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5" />
              <span>I obtained the customer’s consent in person to photograph their finished hairstyle.</span>
            </label>
          )}
          <input ref={input} type="file" accept={PHOTO_TYPES.join(",")} className="sr-only" onChange={pick} tabIndex={-1} aria-hidden="true" />
          <button onClick={() => input.current?.click()} disabled={busy || (needsAsk && !agreed)}
            className="focus-ring flex w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-panel disabled:opacity-60">
            <Camera size={14} /> {busy ? "Uploading…" : "Add photo of the finished style"}
          </button>
          <p className="mt-2 text-xs text-muted">{PHOTO_NOTE} JPEG, PNG or WebP, up to 2 MB.</p>
        </>
      ) : may.reason === "limit" ? (
        <p className="text-xs text-muted">{PHOTO_MAX_PER_BOOKING} photos is the most for one booking. Remove one to add another.</p>
      ) : null}
      <ErrorNote result={result} />
      {viewing != null && <PhotoViewer photos={photos} index={viewing} title="Style photos of this booking" onClose={() => setViewing(null)} />}
    </div>
  );
}
