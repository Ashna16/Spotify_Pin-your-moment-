/**
 * RocketRide Pipeline: playlist_generation_pipeline
 * Groups suggestions by pin emotion — min 5 tracks per emotion section.
 */

import { NextRequest, NextResponse } from "next/server";
import { callClaude } from "@/lib/claude";
import { EMOTION_META } from "@/lib/emotions";
import { getMomentsByUser, getSongById, savePlaylist } from "@/lib/db";
import { getSimilarTracks } from "@/lib/lastfm";
import {
  assignDistinctPredictedMoments,
  buildPredictedMomentNote,
  predictLikeTimestamp,
} from "@/lib/predict-moment";
import { pickTracksMinCount, trackKey } from "@/lib/track-picker";
import { normalizeMatchScore, resolveYouTubeEmbedUrl } from "@/lib/youtube";
import { xtraceSearch } from "@/lib/xtrace";
import {
  EmotionTag,
  EmotionTrackSection,
  PinnedMoment,
  SimilarTrackSuggestion,
  Song,
} from "@/types";
import { v4 as uuidv4 } from "uuid";

const MIN_PER_EMOTION = 5;
const MIN_MATCH = 0.5;

export const runtime = "edge";
export async function POST(req: NextRequest) {
  const { user_id } = await req.json();
  const moments = await getMomentsByUser(user_id);

  if (moments.length === 0) {
    return NextResponse.json(
      { error: "Pin at least one moment before generating" },
      { status: 400 }
    );
  }

  const dominantEmotion = getMostCommonEmotion(moments.map((m) => m.emotion_tag));
  const xtraceMemories = await xtraceSearch(
    user_id,
    `emotional music moments ${dominantEmotion}`,
    8
  );

  const momentsByEmotion = groupMomentsByEmotion(moments);
  const emotionSections: EmotionTrackSection[] = [];

  for (const [emotion, emotionMoments] of momentsByEmotion) {
    const meta = EMOTION_META[emotion];
    const rawForEmotion = await collectSuggestionsForEmotion(emotion, emotionMoments);
    const picked = assignDistinctPredictedMoments(
      pickTracksMinCount(rawForEmotion, MIN_PER_EMOTION, MIN_MATCH)
    );

    const withEmbeds = await Promise.all(
      picked.map(async (t) => ({
        ...t,
        embed_url: await resolveYouTubeEmbedUrl(t.artist, t.title),
      }))
    );

    if (withEmbeds.length > 0) {
      emotionSections.push({
        emotion,
        label: meta.label,
        emoji: meta.emoji,
        pin_count: emotionMoments.length,
        tracks: withEmbeds,
      });
    }
  }

  const allTracks = emotionSections.flatMap((s) => s.tracks);
  const seedMoments = moments.slice(0, 10);

  const momentsSummary = (
    await Promise.all(
      seedMoments.map(async (m) => {
        const s = await getSongById(m.song_id);
        return `- moment_id=${m.id}: "${s?.title}" by ${s?.artist} @ ${m.timestamp_seconds}s, emotion=${m.emotion_tag}`;
      })
    )
  ).join("\n");

  const lastfmContext = emotionSections
    .map(
      (section) =>
        `[${section.emotion}] ${section.tracks
          .map(
            (t) =>
              `"${t.title}" by ${t.artist} (match ${t.similarity_match.toFixed(2)}, pin ${t.source_moment_id})`
          )
          .join("; ")}`
    )
    .join("\n");

  const xtraceContext =
    xtraceMemories.length > 0
      ? xtraceMemories.map((m, i) => `[${i + 1}] ${m.content}`).join("\n")
      : "No XTrace memories yet.";

  const prompt = `User pinned moments:
${momentsSummary}

Similar tracks grouped by pin emotion:
${lastfmContext}

XTrace memories:
${xtraceContext}

Write a playlist name and 2-sentence narrative. For each track, write a max-12-word similarity_reason tied to the source pin emotion.

Return ONLY JSON:
{
  "playlist_name": string,
  "narrative": string,
  "tracks": [{ "title": string, "artist": string, "similarity_reason": string, "source_moment_id": string }],
  "memory_citations": string[]
}`;

  let playlistName = "Sonic Echoes of Your Pins";
  let narrative =
    "Each section mirrors a different emotion you pinned — tracks chosen for the same sonic fingerprint at those moments.";
  let memoryCitations = xtraceMemories.slice(0, 3).map((m) => m.content.slice(0, 90) + "…");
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
    if (Array.isArray(parsed.tracks)) {
      parsed.tracks.forEach(
        (t: { title: string; artist: string; similarity_reason: string }) => {
          reasonMap.set(trackKey(t.artist, t.title), t.similarity_reason);
        }
      );
    }
  } catch {
    /* use defaults */
  }

  const applyNarrative = (tracks: SimilarTrackSuggestion[]) =>
    assignDistinctPredictedMoments(
      tracks.map((t) => {
        const key = trackKey(t.artist, t.title);
        return {
          ...t,
          similarity_reason: reasonMap.get(key) ?? t.similarity_reason,
        };
      })
    );

  const finalSections = emotionSections.map((section) => ({
    ...section,
    tracks: applyNarrative(section.tracks),
  }));

  const finalSuggestions = finalSections.flatMap((s) => s.tracks);

  const playlist = {
    id: uuidv4(),
    user_id,
    name: playlistName,
    narrative,
    song_ids: [],
    seeded_from_moment_ids: seedMoments.map((m) => m.id),
    why_each_song: [],
    memory_citations: memoryCitations,
    similar_tracks: finalSuggestions,
    emotion_sections: finalSections,
    created_at: new Date().toISOString(),
    songs: [],
  };

  await savePlaylist(playlist);

  return NextResponse.json({ playlist });
}

function groupMomentsByEmotion(moments: PinnedMoment[]): Map<EmotionTag, PinnedMoment[]> {
  const map = new Map<EmotionTag, PinnedMoment[]>();
  for (const m of moments) {
    const list = map.get(m.emotion_tag) ?? [];
    list.push(m);
    map.set(m.emotion_tag, list);
  }
  return map;
}

async function collectSuggestionsForEmotion(
  emotion: EmotionTag,
  emotionMoments: PinnedMoment[]
): Promise<SimilarTrackSuggestion[]> {
  const seenInSection = new Set<string>();
  const raw: SimilarTrackSuggestion[] = [];

  const lastfmResults = await Promise.allSettled(
    emotionMoments.map(async (moment) => {
      const song = await getSongById(moment.song_id);
      if (!song) return { moment, song: undefined, tracks: [] };
      const tracks = await getSimilarTracks(song.artist, song.title, 15, emotion);
      return { moment, song, tracks };
    })
  );

  interface MomentTracks {
    moment: PinnedMoment;
    song?: Song;
    tracks: Awaited<ReturnType<typeof getSimilarTracks>>;
  }

  const entries: MomentTracks[] = lastfmResults
    .filter((r) => r.status === "fulfilled")
    .map((r) => (r as PromiseFulfilledResult<MomentTracks>).value);

  for (const { moment, song, tracks } of entries) {
    const sourceSong = song ?? (await getSongById(moment.song_id));
    if (!sourceSong) continue;

    for (const track of tracks) {
      const match = normalizeMatchScore(track.match);
      const key = trackKey(track.artist.name, track.name);
      if (seenInSection.has(key)) continue;
      seenInSection.add(key);

      const predictedLike = predictLikeTimestamp(
        moment.timestamp_seconds,
        sourceSong.duration_seconds,
        sourceSong.duration_seconds,
        { trackArtist: track.artist.name, trackTitle: track.name }
      );

      raw.push({
        id: uuidv4(),
        title: track.name,
        artist: track.artist.name,
        embed_url: "",
        similarity_match: match,
        playcount: track.playcount,
        source_moment_id: moment.id,
        source_song_title: sourceSong.title,
        source_song_artist: sourceSong.artist,
        source_timestamp_seconds: moment.timestamp_seconds,
        source_song_duration_seconds: sourceSong.duration_seconds,
        predicted_like_timestamp_seconds: predictedLike,
        predicted_moment_note: buildPredictedMomentNote(
          predictedLike,
          moment.timestamp_seconds,
          sourceSong.title,
          emotion
        ),
        source_emotion: emotion,
        similarity_reason: `${Math.round(match * 100)}% sonic match to your ${emotion} pin in "${sourceSong.title}"`,
      });
    }
  }

  return raw;
}

function getMostCommonEmotion(tags: string[]): string {
  const counts: Record<string, number> = {};
  tags.forEach((t) => (counts[t] = (counts[t] ?? 0) + 1));
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "nostalgic";
}
