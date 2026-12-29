const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export async function appleWebsite(name: string, lat: number, lng: number) {
  const unknown = { found: false, website: null as string | null };
  const key = process.env.SERPAPI_KEY;
  if (!key) return unknown;

  const params = new URLSearchParams({
    engine: "apple_maps",
    query: name,
    center: `${lat},${lng}`,
    api_key: key,
  });

  try {
    const res = await fetch(`https://serpapi.com/search?${params}`);
    if (!res.ok) return unknown;
    const data = await res.json();
    const match = data.local_results?.find(
      (p: { title?: string }) => clean(p.title ?? "") === clean(name)
    );
    const website: string | null = match?.website ?? null;
    return { found: !!match, website };
  } catch {
    return unknown;
  }
}
