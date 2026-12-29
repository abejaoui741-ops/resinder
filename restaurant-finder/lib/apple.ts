import { classifyWebsite } from "./classify";
import { haversineMiles, mapUrl, verifyUrl } from "./geo";
import type { Place } from "./types";

const TYPE_QUERY: Record<string, string> = {
  all: "restaurants",
  restaurant: "restaurants",
  cafe: "cafes",
  bakery: "bakeries",
  fast_food: "fast food",
  bar: "bars",
  ice_cream: "ice cream"
};

interface APlace {
  place_id?: string;
  muid?: string;
  title?: string;
  address?: string;
  phone_formatted?: string;
  phone?: string;
  website?: string;
  type?: string;
  gps_coordinates?: { latitude: number; longitude: number };
}

/** Apple Maps search through SerpApi. Each call uses one SerpApi search. */
export async function searchApple(
  lat: number,
  lon: number,
  radiusMiles: number,
  category: string
): Promise<Place[]> {
  const key = process.env.SERPAPI_KEY;
  if (!key) throw new Error("Apple Maps is not set up yet. Add SERPAPI_KEY in Vercel.");

  const latSpan = (radiusMiles * 2) / 69;
  const lonSpan = latSpan / Math.max(Math.cos((lat * Math.PI) / 180), 0.2);
  const params = new URLSearchParams({
    engine: "apple_maps",
    query: TYPE_QUERY[category] || TYPE_QUERY.all,
    center: `${lat},${lon}`,
    span: `${latSpan.toFixed(4)},${lonSpan.toFixed(4)}`,
    api_key: key
  });

  const res = await fetch(`https://serpapi.com/search?${params}`, { cache: "no-store" });
  if (res.status === 401) throw new Error("SerpApi rejected the key. Check SERPAPI_KEY in Vercel.");
  if (res.status === 429) throw new Error("Your SerpApi searches are used up or too fast. Check your SerpApi dashboard.");
  if (!res.ok) throw new Error(`Apple Maps search returned an error (${res.status}).`);
  const json = (await res.json()) as { local_results?: APlace[] };

  const out: Place[] = [];
  for (const a of json.local_results || []) {
    const gps = a.gps_coordinates;
    if (!gps || !a.title) continue;
    const dist = haversineMiles(lat, lon, gps.latitude, gps.longitude);
    if (dist > radiusMiles + 0.5) continue;
    const cls = classifyWebsite(a.website, false);
    out.push({
      key: `apple:${a.place_id || a.muid || `${a.title}:${gps.latitude},${gps.longitude}`}`,
      source: "apple",
      name: a.title,
      category: a.type || "Food business",
      address: a.address || "",
      phone: a.phone_formatted || a.phone || "",
      website: cls.url,
      websiteStatus: cls.status,
      websiteNote: cls.note,
      rating: null,
      reviewCount: null,
      lat: gps.latitude,
      lon: gps.longitude,
      distanceMiles: Math.round(dist * 10) / 10,
      mapUrl: mapUrl(gps.latitude, gps.longitude),
      verifyUrl: verifyUrl(a.title, a.address || "")
    });
  }
  return out;
}
