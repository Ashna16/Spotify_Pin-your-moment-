import { callClaude } from "@/lib/claude";
import { getMomentsByUser, getSongById, saveRecommendation } from "@/lib/db";
import { getSimilarTracks } from "@/lib/lastfm";
import { pickTracksMinCount, trackKey } from "@/lib/track-picker";
import { normalizeMatchScore } from "@/lib/youtube";
import { xtraceSearch, xtraceWriteArtifact } from "@/lib/xtrace";
import { EmotionTag, RecommendedSong, Song } from "@/types";
import { v4 as uuidv4 } from "uuid";

export interface RecommendationPipelineOutput {
  playlist_name: string;
  narrative: string;
  recommendations: RecommendedSong[];
  memory_citations: string[];
}

export interface RecommendationPipelineResult {
  output: RecommendationPipelineOutput;
  metadata: {
    xtrace_artifact_id: string | null;
    recommendation_id: string;
  };
}

const MIN_RECOMMENDATIONS = 6;
const MIN_RECOMMENDATIONS_FALLBACK = 3;

export async function runRecommendationPipeline(
  user_id: string
): Promise<RecommendationPipelineResult> {
  const xtraceMemories = await xtraceSearch(user_id, "emotional music moments", 8);
  const memoryIds = xtraceMemories.map((m) => m.id);

  const allMoments = await getMomentsByUser(user_id);

  if (allMoments.length === 0) {
    const empty: RecommendationPipelineOutput = {
      playlist_name: "Nothing to discover yet",
      narrative: "Pin some moments first and the recommendation engine will learn your taste.",
      recommendations: [],
      memory_citations: [],
    };
    const rec = {
      id: uuidv4(),
      user_id,
      ...empty,
      created_at: new Date().toISOString(),
    };
    await saveRecommendation(rec);
    return {
      output: empty,
      metadata: { xtrace_artifact_id: null, recommendation_id: rec.id },
    };
  }

  const seedMoments = allMoments.slice(0, 10);
  const lastfmResults = await Promise.allSettled(
    seedMoments.map(async (moment) => {
      const song = await getSongById(moment.song_id);
      if (!song) return { moment, tracks: [] as Awaited<ReturnType<typeof getSimilarTracks>> };
      const tracks = await getSimilarTracks(
        song.artist,
        song.title,
        10,
        moment.emotion_tag
      );
      return { moment, song, tracks };
    })
  );

  interface LastFmEntry {
    moment: (typeof seedMoments)[number];
    song?: Song;
    tracks: Awaited<ReturnType<typeof getSimilarTracks>>;
  }

  const successfulResults: LastFmEntry[] = lastfmResults
    .filter((r) => r.status === "fulfilled")
    .map((r) => (r as PromiseFulfilledResult<LastFmEntry>).value);

  const lastfmSummaryLines: string[] = [];
  const rawPool: Array<{
    title: string;
    artist: string;
    match: number;
    playcount: number;
    moment: (typeof seedMoments)[number];
    sourceSong?: Song;
  }> = [];

  for (const { moment, song, tracks } of successfulResults) {
    const sourceSong = song ?? (await getSongById(moment.song_id));
    for (const track of tracks) {
      const match = normalizeMatchScore(track.match);
      rawPool.push({
        title: track.name,
        artist: track.artist.name,
        match,
        playcount: track.playcount,
        moment,
        sourceSong,
      });
      lastfmSummaryLines.push(
        `"${track.name}" by ${track.artist.name} (similarity: ${match.toFixed(2)}, similar to "${sourceSong?.title}" by ${sourceSong?.artist})`
      );
    }
  }

  const sortedPool = [...rawPool].sort((a, b) => {
    const pop = b.playcount - a.playcount;
    if (pop !== 0) return pop;
    return b.match - a.match;
  });
  const seen = new Set<string>();
  const pickedPool: typeof rawPool = [];

  for (const item of sortedPool) {
    const key = trackKey(item.artist, item.title);
    if (seen.has(key)) continue;
    seen.add(key);
    pickedPool.push(item);
    if (pickedPool.length >= MIN_RECOMMENDATIONS * 2) break;
  }

  let topItems = pickTracksMinCount(
    pickedPool.map((p) => ({
      title: p.title,
      artist: p.artist,
      similarity_match: p.match,
      playcount: p.playcount,
    })),
    MIN_RECOMMENDATIONS,
    0.5
  );

  if (topItems.length < MIN_RECOMMENDATIONS_FALLBACK && pickedPool.length > 0) {
    topItems = pickTracksMinCount(
      pickedPool.map((p) => ({
        title: p.title,
        artist: p.artist,
        similarity_match: p.match,
        playcount: p.playcount,
      })),
      MIN_RECOMMENDATIONS_FALLBACK,
      0
    );
  }

  let topKeys = new Set(topItems.map((t) => trackKey(t.artist, t.title)));
  let selected = pickedPool.filter((p) => topKeys.has(trackKey(p.artist, p.title)));

  if (selected.length === 0 && pickedPool.length > 0) {
    selected = pickedPool.slice(0, MIN_RECOMMENDATIONS);
  }

  if (selected.length === 0) {
    for (const { moment, song } of successfulResults) {
      const sourceSong = song ?? (await getSongById(moment.song_id));
      if (!sourceSong) continue;
      const fallback = await getSimilarTracks(
        sourceSong.artist,
        sourceSong.title,
        8,
        moment.emotion_tag
      );
      for (const track of fallback) {
        const key = trackKey(track.artist.name, track.name);
        if (topKeys.has(key)) continue;
        topKeys.add(key);
        selected.push({
          title: track.name,
          artist: track.artist.name,
          match: normalizeMatchScore(track.match),
          playcount: track.playcount,
          moment,
          sourceSong,
        });
        if (selected.length >= MIN_RECOMMENDATIONS_FALLBACK) break;
      }
      if (selected.length >= MIN_RECOMMENDATIONS_FALLBACK) break;
    }
  }

  const rawRecommendations: Omit<RecommendedSong, "similarity_reason">[] = selected.map(
    (item) => ({
      id: uuidv4(),
      user_id,
      title: item.title,
      artist: item.artist,
      source_moment_id: item.moment.id,
      mood_cluster: item.sourceSong?.mood_cluster ?? "nostalgic",
      embed_url: "",
      created_at: new Date().toISOString(),
    })
  );

  const momentsSummary = (
    await Promise.all(
      seedMoments.map(async (m) => {
        const s = await getSongById(m.song_id);
        return `- "${s?.title}" by ${s?.artist} @ ${m.timestamp_seconds}s, emotion: ${m.emotion_tag}`;
      })
    )
  ).join("\n");

  const xtraceContext =
    xtraceMemories.length > 0
      ? xtraceMemories.map((m, i) => `[${i + 1}] ${m.content}`).join("\n")
      : "No XTrace memories yet.";

  const lastfmContext =
    lastfmSummaryLines.length > 0 ? lastfmSummaryLines.join("\n") : "No Last.fm results.";

  const prompt = `User XTrace memories: ${xtraceContext}. Pinned moments: ${momentsSummary}. Last.fm similar tracks: ${lastfmContext}. For each track explain in max 10 words why it matches this user's emotional fingerprint. Return JSON: { playlist_name: string, narrative: string (2 sentences), recommendations: [{ title, artist, similarity_reason, source_moment_id, mood_cluster }], memory_citations: string[] }`;

  let playlistName = "Discovered For You";
  let narrative =
    "Based on your pinned moments, the agent surfaced tracks that resonate with your emotional fingerprint.";
  let memoryCitations: string[] = xtraceMemories
    .slice(0, 3)
    .map((m) => m.content.slice(0, 90) + "…");
  const reasonMap = new Map<string, string>();

  try {
    let raw = await callClaude(prompt);
    raw = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed = JSON.parse(raw);
    playlistName = parsed.playlist_name ?? playlistName;
    narrative = parsed.narrative ?? narrative;
    if (Array.isArray(parsed.memory_citations) && parsed.memory_citations.length > 0) {
      memoryCitations = parsed.memory_citations;
    }
    if (Array.isArray(parsed.recommendations)) {
      parsed.recommendations.forEach(
        (r: { title: string; artist: string; similarity_reason: string }) => {
          reasonMap.set(trackKey(r.artist, r.title), r.similarity_reason);
        }
      );
    }
  } catch {
    /* use defaults */
  }

  const finalRecs: RecommendedSong[] = rawRecommendations.map((r) => ({
    ...r,
    similarity_reason:
      reasonMap.get(trackKey(r.artist, r.title)) ??
      `Resonates with your ${r.mood_cluster} emotional profile`,
  }));

  const output: RecommendationPipelineOutput = {
    playlist_name: playlistName,
    narrative,
    recommendations: finalRecs,
    memory_citations: memoryCitations,
  };

  let xtrace_artifact_id: string | null = null;
  try {
    xtrace_artifact_id = await xtraceWriteArtifact(
      {
        type: "playlist",
        label: playlistName,
        content: JSON.stringify({
          narrative,
          recommendations: finalRecs.map((r) => ({
            title: r.title,
            artist: r.artist,
            similarity_reason: r.similarity_reason,
          })),
        }),
        provenance: {
          memory_ids: memoryIds.length > 0 ? memoryIds : memoryCitations,
          episode: `playlist_generation_${new Date().toISOString().split("T")[0]}`,
        },
      },
      user_id
    );
  } catch {
    /* continue */
  }

  const recommendation_id = uuidv4();
  await saveRecommendation({
    id: recommendation_id,
    user_id,
    playlist_name: playlistName,
    narrative,
    recommendations: finalRecs,
    memory_citations: memoryCitations,
    created_at: new Date().toISOString(),
  });

  return {
    output,
    metadata: { xtrace_artifact_id, recommendation_id },
  };
}
