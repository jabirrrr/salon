// Style photos have no public address (PHO-1): each one is fetched with the session cookie and shown through a
// Blob URL. Cached per photo id for this visit; cleared (and the URLs released) at sign-out.
const cache = new Map(); // id -> Promise<string | null>

export function photoUrl(id) {
  if (!cache.has(id)) {
    const p = fetch(`/api/photos/${encodeURIComponent(id)}`, { credentials: "include" })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => (b ? URL.createObjectURL(b) : null))
      .catch(() => null);
    p.then((u) => { if (!u) cache.delete(id); }); // failed loads are retried next time
    cache.set(id, p);
  }
  return cache.get(id);
}

export function forgetPhoto(id) {
  const p = cache.get(id);
  cache.delete(id);
  p?.then((u) => u && URL.revokeObjectURL(u));
}

export function clearPhotoCache() {
  for (const id of [...cache.keys()]) forgetPhoto(id);
}
