export function trackKey(artist: string, title: string): string {
  return `${artist}||${title}`.toLowerCase();
}

/** Pick at least `minCount` tracks; artist repeats allowed; only dedupe exact title+artist. */
export function pickTracksMinCount<
  T extends {
    similarity_match: number;
    artist: string;
    title: string;
    playcount?: number;
  },
>(candidates: T[], minCount: number, minMatch = 0.5): T[] {
  const sorted = [...candidates].sort((a, b) => {
    const pop = (b.playcount ?? 0) - (a.playcount ?? 0);
    if (pop !== 0) return pop;
    return b.similarity_match - a.similarity_match;
  });
  const seen = new Set<string>();
  const result: T[] = [];

  const add = (c: T) => {
    const key = trackKey(c.artist, c.title);
    if (seen.has(key)) return false;
    seen.add(key);
    result.push(c);
    return true;
  };

  for (const c of sorted) {
    if (c.similarity_match <= minMatch) continue;
    add(c);
    if (result.length >= minCount) return result;
  }

  for (const c of sorted) {
    add(c);
    if (result.length >= minCount) return result;
  }

  return result;
}
