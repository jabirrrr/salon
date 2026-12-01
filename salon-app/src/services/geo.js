// Nearest branch by map (developer decision 2026-12-01, migration 016). Straight-line distance ("as the crow flies")
// from the customer's point to each branch's map point; each branch serves up to its own range in km.
// The customer's point comes from a WhatsApp location pin, or from Google's Geocoding API for a typed address.
// The point and the typed text are used once and never stored or logged. The key comes from GOOGLE_MAPS_API_KEY only.

/** Kilometres between two points (haversine), rounded to 0.1 km. */
export function km(a, b) {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

export const validPoint = (p) => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng)
  && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 && !(p.lat === 0 && p.lng === 0);

/**
 * Branches sorted by distance from the point. Branches without a map point are left out.
 * @returns {{ inRange: Array<branch & {km}>, all: Array<branch & {km}> }}
 */
export function byDistance(point, branches) {
  const all = branches
    .filter((b) => validPoint({ lat: Number(b.lat), lng: Number(b.lng) }) && b.lat != null && b.lng != null)
    .map((b) => ({ ...b, km: km(point, { lat: Number(b.lat), lng: Number(b.lng) }) }))
    .sort((x, y) => x.km - y.km || String(x.name).localeCompare(String(y.name)));
  return { all, inRange: all.filter((b) => b.km <= Number(b.range_km ?? 5)) };
}

// ---- Google Geocoding (address -> point). Tests swap in a fake: no network. ----
let fakeGeocoder = null;
/** Tests only: fn(text) -> {lat,lng} | null | throws. Pass null to go back to the real one. */
export const setGeocoderForTests = (fn) => { fakeGeocoder = fn; };

/**
 * Where is this typed address? India only, leaning towards Chennai. null when Google has no answer, no key is set,
 * or the call fails (the chat then falls back to the branch list). Never logs the text or the key.
 */
export async function geocode(text) {
  const q = String(text ?? "").trim().slice(0, 200);
  if (q.length < 3) return null;
  if (fakeGeocoder) {
    try { const p = await fakeGeocoder(q); return validPoint(p) ? p : null; } catch { return null; }
  }
  const key = (process.env.GOOGLE_MAPS_API_KEY || "").trim();
  if (!key || process.env.NODE_ENV === "test") return null;
  const url = "https://maps.googleapis.com/maps/api/geocode/json?" + new URLSearchParams({
    address: q, components: "country:IN", region: "in",
    bounds: "12.75,79.95|13.25,80.35",             // Chennai and around: preferred, not a hard limit
    key,
  });
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) { console.warn(`[geo] geocoding failed ${res.status}`); return null; }
    const j = await res.json();
    if (j.status !== "OK") { if (j.status !== "ZERO_RESULTS") console.warn(`[geo] geocoding status ${String(j.status).slice(0, 30)}`); return null; }
    const loc = j.results?.[0]?.geometry?.location;
    const p = loc ? { lat: Number(loc.lat), lng: Number(loc.lng) } : null;
    return validPoint(p) ? p : null;
  } catch (e) {
    console.warn(`[geo] geocoding failed: ${e?.name ?? "Error"}`);
    return null;
  }
}
