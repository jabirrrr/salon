// Branch map point (migration 016). Staff paste what Google Maps shows: "12.9249, 80.1000" (right-click the spot,
// then click the numbers to copy them) or a Google Maps link with the point in it. The server checks again.

const num = (s) => Number(String(s).replace(",", "."));
/** "12.9249, 80.1000" | "12.9249 80.1000" | a maps link with @lat,lng or q=lat,lng  ->  { lat, lng } or null. */
export function parsePoint(text) {
  const s = String(text ?? "").trim();
  if (!s) return null;
  const m = /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/.exec(s) || /[?&](?:q|query|ll)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/.exec(s)
    || /^(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(s);
  if (!m) return null;
  const lat = num(m[1]), lng = num(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}

export const RANGE = { min: 0.5, max: 50 };
/** "6" | "6.5" -> 6.5, or null when it isn't a range from 0.5 to 50 km in steps of 0.5. */
export function parseRange(text) {
  const v = num(String(text ?? "").trim());
  if (!Number.isFinite(v) || v < RANGE.min || v > RANGE.max || Math.round(v * 2) !== v * 2) return null;
  return v;
}

export const pointText = (b) => (b?.lat != null && b?.lng != null ? `${b.lat}, ${b.lng}` : "");
export const mapsLink = (b) => `https://www.google.com/maps?q=${b.lat},${b.lng}`;
