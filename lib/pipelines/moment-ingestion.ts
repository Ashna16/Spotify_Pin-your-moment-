import { callClaude } from "@/lib/claude";
import { saveMoment, updateMoment } from "@/lib/db";
import { xtraceWrite, buildEpisode } from "@/lib/xtrace";
import { EmotionTag, MomentProfile, PinnedMoment } from "@/types";
import { v4 as uuidv4 } from "uuid";

export interface MomentIngestionInput {
  song_id: string;
  title: string;
  artist: string;
  timestamp_seconds: number;
  emotion_tag: EmotionTag;
  note?: string;
  energy: number;
  valence: number;
  tempo: number;
  mood_cluster: string;
  user_id: string;
  moment_id?: string;
}

export interface MomentIngestionResult {
  output: MomentProfile;
  metadata: {
    xtrace_memory_id: string | null;
    moment_id: string;
  };
}

export async function runMomentIngestionPipeline(
  input: MomentIngestionInput
): Promise<MomentIngestionResult> {
  const {
    song_id,
    title,
    artist,
    timestamp_seconds,
    emotion_tag,
    note = "",
    energy,
    valence,
    tempo,
    mood_cluster,
    user_id,
    moment_id: existingMomentId,
  } = input;

  // Step 1 — input received
  const momentId = existingMomentId ?? uuidv4();
  if (!existingMomentId) {
    const moment: PinnedMoment = {
      id: momentId,
      user_id,
      song_id,
      timestamp_seconds,
      emotion_tag,
      note,
      moment_profile: null,
      xtrace_memory_id: null,
      created_at: new Date().toISOString(),
    };
    await saveMoment(moment);
  }

  // Step 2 — LLM profile (Butterbase gateway)
  const prompt = `User pinned a moment at ${timestamp_seconds}s in '${title}' by ${artist}. Emotion: ${emotion_tag}. Note: '${note || "(no note)"}'. Audio: energy=${energy}, valence=${valence}, tempo=${tempo}bpm, mood_cluster=${mood_cluster}. Return JSON: { primary_emotion: string, intensity: number (1-10), mood_description: string (max 12 words), keywords: string[] (3 items), memory_summary: string (1 sentence), lastfm_seed_tags: string[] (3 lastfm style tags) }`;

  let momentProfile: MomentProfile & { lastfm_seed_tags?: string[] } = {
    primary_emotion: emotion_tag,
    intensity: 7,
    mood_description: `A moment of ${emotion_tag} captured during '${title}'.`,
    keywords: [emotion_tag, mood_cluster, artist.split(" ")[0].toLowerCase()],
    memory_summary: `User felt ${emotion_tag} at ${timestamp_seconds}s in '${title}' by ${artist}.`,
    lastfm_seed_tags: [emotion_tag, mood_cluster, artist.toLowerCase()],
  };

  try {
    let raw = await callClaude(prompt);
    raw = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    momentProfile = JSON.parse(raw);
  } catch {
    // use defaults above
  }

  // Step 3 — XTrace memory write
  let xtrace_memory_id: string | null = null;
  try {
    xtrace_memory_id = await xtraceWrite({
      content: momentProfile.memory_summary,
      episode: buildEpisode(user_id, title),
      metadata: {
        song_id,
        artist,
        emotion_tag,
        timestamp_seconds,
        mood_cluster,
        user_id,
      },
    });
  } catch {
    // continue without XTrace
  }

  // Step 4 — Butterbase save
  await updateMoment(momentId, {
    moment_profile: momentProfile,
    xtrace_memory_id,
  });

  return {
    output: momentProfile,
    metadata: { xtrace_memory_id, moment_id: momentId },
  };
}
