/**
 * Resolve YouTube video IDs for artist+title search.
 * Uses YouTube Data API when YOUTUBE_API_KEY is set, else Invidious public API.
 */

const INNERTUBE_KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";
const INVIDIOUS_INSTANCES = [
  "https://yewtu.be",
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
];

export function normalizeMatchScore(match: number): number {
  if (match > 1) return match / 100;
  return match;
}

export function buildYouTubeWatchUrl(artist: string, title: string): string {
  const q = encodeURIComponent(`${artist} ${title} official audio`);
  return `https://www.youtube.com/results?search_query=${q}`;
}

export function buildYouTubeEmbedFromId(videoId: string, startSeconds?: number): string {
  const start = startSeconds && startSeconds > 0 ? `&start=${Math.floor(startSeconds)}` : "";
  return `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1${start}`;
}

async function searchYouTubeApi(artist: string, title: string): Promise<string | null> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;

  const q = encodeURIComponent(`${artist} ${title}`);
  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1&videoEmbeddable=true&q=${q}&key=${key}`;

  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.items?.[0]?.id?.videoId ?? null;
  } catch {
    return null;
  }
}

async function searchInnerTube(artist: string, title: string): Promise<string | null> {
  const query = `${artist} ${title} official audio`;

  try {
    const res = await fetch(
      `https://www.youtube.com/youtubei/v1/search?key=${INNERTUBE_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          context: {
            client: {
              clientName: "WEB",
              clientVersion: "2.20240228.01.00",
            },
          },
          query,
        }),
      }
    );
    if (!res.ok) return null;

    const data = await res.json();
    const contents =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
        ?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents ?? [];

    for (const item of contents) {
      const videoId = item?.videoRenderer?.videoId;
      if (videoId) return videoId;
    }
  } catch {
    return null;
  }
  return null;
}

async function searchInvidious(artist: string, title: string): Promise<string | null> {
  const q = encodeURIComponent(`${artist} ${title}`);

  for (const base of INVIDIOUS_INSTANCES) {
    try {
      const res = await fetch(`${base}/api/v1/search?q=${q}&type=video`, {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const videoId = data?.[0]?.videoId;
      if (videoId) return videoId;
    } catch {
      continue;
    }
  }
  return null;
}

export async function resolveYouTubeVideoId(
  artist: string,
  title: string
): Promise<string | null> {
  return (
    (await searchYouTubeApi(artist, title)) ??
    (await searchInnerTube(artist, title)) ??
    (await searchInvidious(artist, title))
  );
}

export async function resolveYouTubeEmbedUrl(
  artist: string,
  title: string
): Promise<string> {
  const videoId = await resolveYouTubeVideoId(artist, title);
  if (videoId) return buildYouTubeEmbedFromId(videoId);
  return buildYouTubeWatchUrl(artist, title);
}
