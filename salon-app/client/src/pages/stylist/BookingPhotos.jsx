import { useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { useStore } from "../../store.jsx";
import { canAddPhoto, checkPhotoFile, photoErrorMessage, photosOf, PHOTO_MAX_PER_BOOKING, PHOTO_NOTE, PHOTO_TYPES } from "../../lib/photos.js";
import PhotoThumb from "../../components/PhotoThumb.jsx";
import { ErrorNote } from "../../components/ui.jsx";

// PHO-1 (demo, sample images only): the stylist adds photos of the FINISHED STYLE to their own booking once it
// has started or is completed, and only when the customer gave photo consent. Max 5 per booking, 2 MB each.
export default function BookingPhotos({ appt }) {
  const { db, user, api, nowStamp } = useStore();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const photos = photosOf(db, appt.id);
  const may = canAddPhoto(db, appt, user.id, nowStamp);

  // Not started yet / cancelled etc.: nothing to show
  if (!may.ok && (may.reason === "not_started" || may.reason === "state" || may.reason === "not_mine") && !photos.length) return null;
  if (!may.ok && may.reason === "consent")
    return <div className="mt-2 px-1 text-[11px] text-muted">No photo consent for this customer</div>;

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be picked again
    setResult(null);
    const c = checkPhotoFile(file);
    if (!c.ok) return setResult(c);
    setBusy(true);
    const r = await api.uploadPhoto(appt.id, file);
    setBusy(false);
    if (!r.ok) return setResult({ ...r, message: photoErrorMessage(r) });
    api.notify("Photo added");
  };
  const remove = async (id) => {
    const r = await api.withdrawPhoto(id);
    api.notify(r.ok ? "Photo removed" : photoErrorMessage(r), r.ok ? "ok" : "error");
  };

  return (
    <div className="mt-2 rounded-xl bg-white px-2.5 py-2">
      {photos.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2" aria-label="Photos of this booking">
          {photos.map((p, i) => (
            <li key={p.id} className="relative">
              <PhotoThumb id={p.id} alt={`Style photo ${i + 1}`} className="h-16 w-16" />
              <button onClick={() => remove(p.id)} aria-label={`Remove style photo ${i + 1}`}
                className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white text-muted shadow ring-1 ring-line hover:text-[#a1203a]">
                <Trash2 size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {may.ok ? (
        <>
          <input ref={input} type="file" accept={PHOTO_TYPES.join(",")} className="sr-only" onChange={pick} tabIndex={-1} aria-hidden="true" />
          <button onClick={() => input.current?.click()} disabled={busy}
            className="focus-ring flex w-full items-center justify-center gap-2 rounded-full border border-line px-3 py-2 text-xs font-medium hover:bg-panel disabled:opacity-60">
            <Camera size={14} /> {busy ? "Uploading…" : "Add photo of the finished style"}
          </button>
          <p className="mt-1.5 text-[11px] text-muted">{PHOTO_NOTE} JPEG, PNG or WebP, up to 2 MB.</p>
        </>
      ) : may.reason === "limit" ? (
        <p className="text-[11px] text-muted">{PHOTO_MAX_PER_BOOKING} photos is the most for one booking. Remove one to add another.</p>
      ) : null}
      <ErrorNote result={result} />
    </div>
  );
}
