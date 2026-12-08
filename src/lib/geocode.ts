export function hasCoords(loc?: { lat?: number | null; lng?: number | null } | null): boolean {
  if (!loc) return false;
  const lat = Number(loc.lat) || 0;
  const lng = Number(loc.lng) || 0;
  return lat !== 0 || lng !== 0;
}

export function distanceKm(
  a?: { lat?: number | null; lng?: number | null } | null,
  b?: { lat?: number | null; lng?: number | null } | null
): number | null {
  if (!hasCoords(a) || !hasCoords(b)) return null;
  const lat1 = Number(a!.lat);
  const lng1 = Number(a!.lng);
  const lat2 = Number(b!.lat);
  const lng2 = Number(b!.lng);
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  const q = address.trim();
  if (!q) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
      { signal: controller.signal }
    );
    const json = await res.json();
    if (Array.isArray(json) && json[0]?.lat && json[0]?.lon) {
      return { lat: parseFloat(json[0].lat), lng: parseFloat(json[0].lon) };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      { signal: controller.signal }
    );
    const json = await res.json();
    return json.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  } catch {
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  } finally {
    clearTimeout(timer);
  }
}
