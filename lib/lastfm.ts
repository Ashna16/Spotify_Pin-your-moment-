/**
 * Last.fm API client — prioritizes popular, recognizable similar tracks.
 */

const LASTFM_BASE = "http://ws.audioscrobbler.com/2.0/";
const LASTFM_API_KEY = process.env.LASTFM_API_KEY;

export interface LastFmTrack {
  name: string;
  artist: { name: string };
  match: number;
  playcount: number;
  url: string;
}

/** Mega-hits by emotion — recognizable songs people actually know. */
const EMOTION_MAINSTREAM: Record<
  string,
  { name: string; artist: string; playcount: number }[]
> = {
  loved: [
    { name: "Sunflower", artist: "Post Malone", playcount: 900_000_000 },
    { name: "Circles", artist: "Post Malone", playcount: 800_000_000 },
    { name: "Perfect", artist: "Ed Sheeran", playcount: 1_200_000_000 },
    { name: "Shape of You", artist: "Ed Sheeran", playcount: 1_500_000_000 },
    { name: "Stay", artist: "The Kid LAROI", playcount: 700_000_000 },
    { name: "All of Me", artist: "John Legend", playcount: 900_000_000 },
    { name: "Someone Like You", artist: "Adele", playcount: 1_000_000_000 },
    { name: "Shallow", artist: "Lady Gaga", playcount: 850_000_000 },
    { name: "Watermelon Sugar", artist: "Harry Styles", playcount: 750_000_000 },
    { name: "Thinking Out Loud", artist: "Ed Sheeran", playcount: 800_000_000 },
  ],
  energized: [
    { name: "Blinding Lights", artist: "The Weeknd", playcount: 1_400_000_000 },
    { name: "Levitating", artist: "Dua Lipa", playcount: 900_000_000 },
    { name: "Uptown Funk", artist: "Mark Ronson", playcount: 1_100_000_000 },
    { name: "Can't Hold Us", artist: "Macklemore & Ryan Lewis", playcount: 700_000_000 },
    { name: "Happy", artist: "Pharrell Williams", playcount: 800_000_000 },
    { name: "Don't Start Now", artist: "Dua Lipa", playcount: 600_000_000 },
    { name: "Stronger", artist: "Kanye West", playcount: 500_000_000 },
    { name: "Titanium", artist: "David Guetta", playcount: 650_000_000 },
  ],
  hopeful: [
    { name: "Golden Hour", artist: "JVKE", playcount: 400_000_000 },
    { name: "Good Days", artist: "SZA", playcount: 500_000_000 },
    { name: "Here Comes the Sun", artist: "The Beatles", playcount: 600_000_000 },
    { name: "Count on Me", artist: "Bruno Mars", playcount: 350_000_000 },
    { name: "Viva La Vida", artist: "Coldplay", playcount: 700_000_000 },
    { name: "A Sky Full of Stars", artist: "Coldplay", playcount: 550_000_000 },
  ],
  nostalgic: [
    { name: "End of Beginning", artist: "Djo", playcount: 600_000_000 },
    { name: "Heat Waves", artist: "Glass Animals", playcount: 900_000_000 },
    { name: "Mr. Brightside", artist: "The Killers", playcount: 800_000_000 },
    { name: "Take Me Home, Country Roads", artist: "John Denver", playcount: 400_000_000 },
    { name: "Dreams", artist: "Fleetwood Mac", playcount: 600_000_000 },
    { name: "Yellow", artist: "Coldplay", playcount: 700_000_000 },
    { name: "The Night We Met", artist: "Lord Huron", playcount: 500_000_000 },
  ],
  melancholy: [
    { name: "drivers license", artist: "Olivia Rodrigo", playcount: 900_000_000 },
    { name: "Someone You Loved", artist: "Lewis Capaldi", playcount: 800_000_000 },
    { name: "When the Party's Over", artist: "Billie Eilish", playcount: 700_000_000 },
    { name: "Fix You", artist: "Coldplay", playcount: 650_000_000 },
    { name: "Let Her Go", artist: "Passenger", playcount: 600_000_000 },
    { name: "Skinny Love", artist: "Bon Iver", playcount: 400_000_000 },
  ],
  peaceful: [
    { name: "What a Wonderful World", artist: "Louis Armstrong", playcount: 500_000_000 },
    { name: "Three Little Birds", artist: "Bob Marley & The Wailers", playcount: 450_000_000 },
    { name: "Breathe Me", artist: "Sia", playcount: 300_000_000 },
    { name: "River Flows in You", artist: "Yiruma", playcount: 350_000_000 },
  ],
  anxious: [
    { name: "bad guy", artist: "Billie Eilish", playcount: 900_000_000 },
    { name: "Creep", artist: "Radiohead", playcount: 700_000_000 },
    { name: "Numb", artist: "Linkin Park", playcount: 800_000_000 },
    { name: "Boulevard of Broken Dreams", artist: "Green Day", playcount: 600_000_000 },
  ],
  calm: [
    { name: "Strawberry Swing", artist: "Coldplay", playcount: 300_000_000 },
    { name: "Banana Pancakes", artist: "Jack Johnson", playcount: 250_000_000 },
    { name: "Put Your Records On", artist: "Corinne Bailey Rae", playcount: 200_000_000 },
  ],
};

function parseMatch(raw: unknown): number {
  const n = typeof raw === "string" ? parseFloat(raw) : Number(raw);
  if (!Number.isFinite(n)) return 0;
  return n > 1 ? n / 100 : n;
}

function parsePlaycount(raw: unknown): number {
  const n = typeof raw === "string" ? parseInt(raw, 10) : Number(raw ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function trackDedupeKey(artist: string, title: string): string {
  return `${artist}||${title}`.toLowerCase();
}

function isSameTrack(
  a: { artist: string; title: string },
  b: { artist: string; title: string }
): boolean {
  return trackDedupeKey(a.artist, a.title) === trackDedupeKey(b.artist, b.title);
}

function normalizeApiTrack(
  raw: Record<string, unknown>,
  fallbackMatch: number
): LastFmTrack | null {
  const name = String(raw.name ?? "");
  const artistName = String(
    (raw.artist as { name?: string })?.name ?? raw.artist ?? ""
  );
  if (!name || !artistName) return null;
  return {
    name,
    artist: { name: artistName },
    match: parseMatch(raw.match) || fallbackMatch,
    playcount: parsePlaycount(raw.playcount),
    url: String(raw.url ?? ""),
  };
}

async function lastfmFetch(method: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(LASTFM_BASE);
  url.searchParams.set("method", method);
  url.searchParams.set("api_key", LASTFM_API_KEY!);
  url.searchParams.set("format", "json");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
  if (!res.ok) return null;
  return res.json();
}

async function fetchSimilarTracks(
  artist: string,
  title: string,
  limit: number
): Promise<LastFmTrack[]> {
  const data = (await lastfmFetch("track.getSimilar", {
    artist,
    track: title,
    limit: String(limit),
  })) as { similartracks?: { track?: unknown } } | null;
  if (!data) return [];

  let raw = data?.similartracks?.track ?? [];
  if (!Array.isArray(raw)) raw = raw ? [raw] : [];

  return (raw as Record<string, unknown>[])
    .map((t, i) => normalizeApiTrack(t, Math.max(0.55, 0.9 - i * 0.03)))
    .filter((t): t is LastFmTrack => t !== null)
    .filter(
      (t) =>
        !isSameTrack(
          { artist: t.artist.name, title: t.name },
          { artist, title }
        )
    );
}

async function fetchArtistTopTracks(artist: string, limit: number): Promise<LastFmTrack[]> {
  const data = (await lastfmFetch("artist.getTopTracks", {
    artist,
    limit: String(limit),
  })) as { toptracks?: { track?: unknown } } | null;
  if (!data) return [];

  let raw = data?.toptracks?.track ?? [];
  if (!Array.isArray(raw)) raw = raw ? [raw] : [];

  return (raw as Record<string, unknown>[])
    .map((t, i) => normalizeApiTrack(t, Math.max(0.6, 0.85 - i * 0.04)))
    .filter((t): t is LastFmTrack => t !== null);
}

function emotionMainstreamTracks(emotionHint?: string, limit = 8): LastFmTrack[] {
  const pool =
    (emotionHint ? EMOTION_MAINSTREAM[emotionHint] : undefined) ??
    EMOTION_MAINSTREAM.nostalgic ??
    [];
  return pool.slice(0, limit).map((t, i) => ({
    name: t.name,
    artist: { name: t.artist },
    match: Math.max(0.65, 0.88 - i * 0.03),
    playcount: t.playcount,
    url: "",
  }));
}

function rankByPopularity(tracks: LastFmTrack[]): LastFmTrack[] {
  return [...tracks].sort((a, b) => {
    const popDiff = b.playcount - a.playcount;
    if (popDiff !== 0) return popDiff;
    return b.match - a.match;
  });
}

function mergeTrackPools(...pools: LastFmTrack[][]): LastFmTrack[] {
  const seen = new Set<string>();
  const merged: LastFmTrack[] = [];
  for (const pool of pools) {
    for (const t of pool) {
      const key = trackDedupeKey(t.artist.name, t.name);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(t);
    }
  }
  return rankByPopularity(merged);
}

/** Popular similar tracks — sonic match + chart hits + emotion mainstream. */
export async function getMainstreamSimilarTracks(
  artist: string,
  title: string,
  limit = 5,
  emotionHint?: string
): Promise<LastFmTrack[]> {
  if (LASTFM_API_KEY) {
    try {
      const [similar, artistHits, emotionHits] = await Promise.all([
        fetchSimilarTracks(artist, title, 20),
        fetchArtistTopTracks(artist, 8),
        Promise.resolve(emotionMainstreamTracks(emotionHint, 10)),
      ]);

      const merged = mergeTrackPools(similar, artistHits, emotionHits);
      if (merged.length > 0) return merged.slice(0, limit);
    } catch {
      /* fall through */
    }
  }

  return generateMockSimilarTracks(artist, title, limit, emotionHint);
}

/** @deprecated Use getMainstreamSimilarTracks */
export async function getSimilarTracks(
  artist: string,
  title: string,
  limit = 3,
  emotionHint?: string
): Promise<LastFmTrack[]> {
  return getMainstreamSimilarTracks(artist, title, limit, emotionHint);
}

function generateMockSimilarTracks(
  artist: string,
  title: string,
  limit: number,
  emotionHint?: string
): LastFmTrack[] {
  const emotionHits = emotionMainstreamTracks(emotionHint, 12);
  const allEmotion = Object.values(EMOTION_MAINSTREAM).flat();
  const hash = (artist + title).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const extraPool = allEmotion.filter((_, i) => (i + hash) % 3 === 0);

  const candidates: LastFmTrack[] = [
    ...emotionHits,
    ...extraPool.map((t, i) => ({
      name: t.name,
      artist: { name: t.artist },
      match: Math.max(0.6, 0.85 - i * 0.03),
      playcount: t.playcount,
      url: "",
    })),
  ];

  const merged = mergeTrackPools(
    candidates.filter(
      (t) =>
        !isSameTrack(
          { artist: t.artist.name, title: t.name },
          { artist, title }
        )
    )
  );

  return merged.slice(0, limit).map((t, i) => ({
    ...t,
    match: Math.round((0.92 - i * 0.04) * 100) / 100,
  }));
}

/** @deprecated Use resolveYouTubeEmbedUrl from lib/youtube.ts */
export function buildYouTubeEmbedUrl(artist: string, title: string): string {
  const q = encodeURIComponent(`${artist} ${title} official`);
  return `https://www.youtube.com/results?search_query=${q}`;
}
