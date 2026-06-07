/**
 * Data layer — Butterbase when configured, in-memory XTrace cache always.
 */

import {
  User,
  Song,
  PinnedMoment,
  Playlist,
  XTraceMemory,
  Recommendation,
  SimilarTrackSuggestion,
  EmotionTrackSection,
} from "@/types";
import { buildSeededSongs } from "./songs";
import {
  bbDelete,
  bbGet,
  bbInsert,
  bbList,
  bbUpdate,
  ensureSchema,
  isButterbaseConfigured,
} from "./butterbase";

declare global {
  // eslint-disable-next-line no-var
  var __db: DB | undefined;
}

interface DB {
  users: Map<string, User>;
  songs: Map<string, Song>;
  moments: Map<string, PinnedMoment>;
  playlists: Map<string, Playlist>;
  xtraceMemories: Map<string, XTraceMemory>;
  recommendations: Map<string, Recommendation>;
  seeded: boolean;
}

function createDB(): DB {
  return {
    users: new Map(),
    songs: new Map(),
    moments: new Map(),
    playlists: new Map(),
    xtraceMemories: new Map(),
    recommendations: new Map(),
    seeded: false,
  };
}

function getMemDB(): DB {
  if (!global.__db) global.__db = createDB();
  if (!global.__db.recommendations) global.__db.recommendations = new Map();
  return global.__db;
}

function asStringArray(value: unknown): string[] {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(value) ? value.map(String) : [];
}

/** Butterbase jsonb columns accept stringified JSON for array/object values. */
function serializeJsonbRow(
  row: Record<string, unknown>,
  jsonbFields: string[]
): Record<string, unknown> {
  const out = { ...row };
  for (const field of jsonbFields) {
    const value = out[field];
    if (value !== undefined && value !== null && typeof value !== "string") {
      out[field] = JSON.stringify(value);
    }
  }
  return out;
}

function extractFromWhy<T>(row: Record<string, unknown>, key: string): T | undefined {
  const why = parseJsonField<Array<Record<string, unknown>>>(row.why_each_song, []);
  const entry = why.find((w) => w[key]);
  return entry?.[key] as T | undefined;
}

function extractSimilarTracks(row: Record<string, unknown>): SimilarTrackSuggestion[] {
  const direct = parseJsonField<SimilarTrackSuggestion[]>(row.similar_tracks, []);
  if (direct.length > 0) return direct;

  const why = parseJsonField<Array<Record<string, unknown>>>(row.why_each_song, []);
  return why
    .filter((w) => w._similar)
    .map((w) => w._similar as SimilarTrackSuggestion);
}

function extractEmotionSections(row: Record<string, unknown>): EmotionTrackSection[] {
  const direct = parseJsonField<EmotionTrackSection[]>(row.emotion_sections, []);
  if (direct.length > 0) return direct;
  return extractFromWhy<EmotionTrackSection[]>(row, "_sections") ?? [];
}

function rowToPlaylist(row: Record<string, unknown>): Playlist {
  const similar_tracks = extractSimilarTracks(row);
  const emotion_sections = extractEmotionSections(row);
  const why_each_song = parseJsonField<Array<{ song_id: string; reason: string }>>(
    row.why_each_song,
    []
  ).filter((w) => {
    const r = w as Record<string, unknown>;
    return !r._similar && !r._sections;
  });

  return {
    id: String(row.id),
    user_id: String(row.user_id),
    name: String(row.name),
    narrative: String(row.narrative ?? ""),
    song_ids: asStringArray(row.song_ids),
    seeded_from_moment_ids: asStringArray(row.seeded_from_moment_ids),
    why_each_song: why_each_song.length > 0 ? why_each_song : undefined,
    memory_citations: asStringArray(row.memory_citations),
    similar_tracks: similar_tracks.length > 0 ? similar_tracks : undefined,
    emotion_sections: emotion_sections.length > 0 ? emotion_sections : undefined,
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function parseJsonField<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

function songKey(title: string, artist: string): string {
  return `${title.trim().toLowerCase()}:${artist.trim().toLowerCase()}`;
}

async function reconcileLegacySongDuplicates(seedSongs: Song[]): Promise<void> {
  const canonicalByKey = new Map(seedSongs.map((s) => [songKey(s.title, s.artist), s.id]));
  const existing = await bbList<Song>("songs", "?limit=200");

  for (const row of existing) {
    const canonicalId = canonicalByKey.get(songKey(row.title, row.artist));
    if (!canonicalId || row.id === canonicalId) continue;

    const moments = await bbList<PinnedMoment>(
      "pinned_moments",
      `?song_id=eq.${row.id}&limit=200`
    );
    for (const moment of moments) {
      await bbUpdate("pinned_moments", moment.id, { song_id: canonicalId });
    }

    try {
      await bbDelete("songs", row.id);
    } catch {
      // If delete fails, duplicates are still filtered from the returned list.
    }
  }
}

function dedupeSongsByTitleArtist(songs: Song[], seedSongs: Song[]): Song[] {
  const canonicalByKey = new Map(seedSongs.map((s) => [songKey(s.title, s.artist), s]));
  const seen = new Set<string>();
  const out: Song[] = [];

  for (const song of songs) {
    const key = songKey(song.title, song.artist);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(canonicalByKey.get(key) ?? song);
  }

  return out.sort((a, b) => a.title.localeCompare(b.title));
}

function rowToRecommendation(row: Record<string, unknown>): Recommendation {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    playlist_name: String(row.playlist_name),
    narrative: String(row.narrative ?? ""),
    recommendations: parseJsonField(row.recommendations, []),
    memory_citations: asStringArray(row.memory_citations),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

export async function ensureSeeded(): Promise<Song[]> {
  if (isButterbaseConfigured()) {
    await ensureSchema();
    const songs = buildSeededSongs();
    const existing = await bbList<Song>("songs", "?limit=200");
    const existingById = new Map(existing.map((s) => [s.id, s]));
    for (const song of songs) {
      const prev = existingById.get(song.id);
      if (!prev) {
        await bbInsert("songs", song as unknown as Record<string, unknown>);
      } else if (prev.youtube_video_id !== song.youtube_video_id) {
        await bbUpdate("songs", song.id, {
          youtube_video_id: song.youtube_video_id,
        });
      }
    }
    await reconcileLegacySongDuplicates(songs);
    const listed = await bbList<Song>("songs", "?limit=200&order=title.asc");
    return dedupeSongsByTitleArtist(listed, songs);
  }

  const db = getMemDB();
  const songs = buildSeededSongs();
  if (!db.seeded) {
    songs.forEach((s) => db.songs.set(s.id, s));
    db.seeded = true;
  } else {
    const canonicalByKey = new Map(songs.map((s) => [songKey(s.title, s.artist), s]));
    for (const song of songs) {
      const prev = db.songs.get(song.id);
      if (!prev) {
        db.songs.set(song.id, song);
      } else if (prev.youtube_video_id !== song.youtube_video_id) {
        db.songs.set(song.id, { ...prev, youtube_video_id: song.youtube_video_id });
      }
    }
    for (const [id, row] of Array.from(db.songs.entries())) {
      const canonical = canonicalByKey.get(songKey(row.title, row.artist));
      if (canonical && id !== canonical.id) {
        db.songs.delete(id);
        for (const moment of db.moments.values()) {
          if (moment.song_id === id) {
            db.moments.set(moment.id, { ...moment, song_id: canonical.id });
          }
        }
      }
    }
  }
  return dedupeSongsByTitleArtist(Array.from(db.songs.values()), songs);
}

export async function createUser(id: string, display_name: string): Promise<User> {
  const user: User = { id, display_name, created_at: new Date().toISOString() };

  if (isButterbaseConfigured()) {
    await ensureSchema();
    const existing = await bbGet<User>("users", id);
    if (existing) return existing;
    return bbInsert<User>("users", user as unknown as Record<string, unknown>);
  }

  getMemDB().users.set(id, user);
  return user;
}

export async function getUser(id: string): Promise<User | undefined> {
  if (isButterbaseConfigured()) {
    return (await bbGet<User>("users", id)) ?? undefined;
  }
  return getMemDB().users.get(id);
}

export async function getSongs(): Promise<Song[]> {
  return ensureSeeded();
}

export async function getSongById(id: string): Promise<Song | undefined> {
  await ensureSeeded();
  if (isButterbaseConfigured()) {
    return (await bbGet<Song>("songs", id)) ?? undefined;
  }
  return getMemDB().songs.get(id);
}

export async function saveMoment(moment: PinnedMoment): Promise<PinnedMoment> {
  if (isButterbaseConfigured()) {
    await ensureSchema();
    const payload = serializeJsonbRow(moment as unknown as Record<string, unknown>, [
      "moment_profile",
    ]);
    return bbInsert<PinnedMoment>("pinned_moments", payload);
  }
  getMemDB().moments.set(moment.id, moment);
  return moment;
}

export async function updateMoment(
  id: string,
  updates: Partial<PinnedMoment>
): Promise<PinnedMoment | null> {
  if (isButterbaseConfigured()) {
    try {
      const payload = serializeJsonbRow(updates as Record<string, unknown>, ["moment_profile"]);
      return await bbUpdate<PinnedMoment>("pinned_moments", id, payload);
    } catch {
      return null;
    }
  }

  const db = getMemDB();
  const existing = db.moments.get(id);
  if (!existing) return null;
  const updated = { ...existing, ...updates };
  db.moments.set(id, updated);
  return updated;
}

export async function getMomentsByUser(user_id: string): Promise<PinnedMoment[]> {
  if (isButterbaseConfigured()) {
    const rows = await bbList<PinnedMoment>(
      "pinned_moments",
      `?user_id=eq.${user_id}&order=created_at.desc&limit=200`
    );
    return rows;
  }

  return Array.from(getMemDB().moments.values())
    .filter((m) => m.user_id === user_id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function savePlaylist(playlist: Playlist): Promise<Playlist> {
  const { songs: _songs, similar_tracks, emotion_sections, ...row } = playlist;

  if (isButterbaseConfigured()) {
    await ensureSchema();
    const rest = row;
    const whyPayload = [
      ...(emotion_sections?.length
        ? [{ song_id: "", reason: "", _sections: emotion_sections }]
        : []),
      ...(rest.why_each_song ?? []),
      ...(similar_tracks?.map((t) => ({
        song_id: "",
        reason: t.similarity_reason,
        _similar: t,
      })) ?? []),
    ];
    const payload = serializeJsonbRow(
      { ...rest, why_each_song: whyPayload } as unknown as Record<string, unknown>,
      ["song_ids", "seeded_from_moment_ids", "why_each_song", "memory_citations"]
    );
    const saved = rowToPlaylist((await bbInsert("playlists", payload)) as Record<string, unknown>);
    return { ...saved, similar_tracks, emotion_sections };
  }

  getMemDB().playlists.set(playlist.id, playlist);
  return playlist;
}

export async function getPlaylistsByUser(user_id: string): Promise<Playlist[]> {
  if (isButterbaseConfigured()) {
    const rows = await bbList<Record<string, unknown>>(
      "playlists",
      `?user_id=eq.${user_id}&order=created_at.desc&limit=50`
    );
    return rows.map(rowToPlaylist);
  }

  return Array.from(getMemDB().playlists.values())
    .filter((p) => p.user_id === user_id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function saveRecommendation(rec: Recommendation): Promise<Recommendation> {
  if (isButterbaseConfigured()) {
    await ensureSchema();
    const payload = serializeJsonbRow(rec as unknown as Record<string, unknown>, [
      "recommendations",
      "memory_citations",
    ]);
    return rowToRecommendation((await bbInsert("recommendations", payload)) as Record<string, unknown>);
  }

  getMemDB().recommendations.set(rec.id, rec);
  return rec;
}

export async function getRecommendationsByUser(user_id: string): Promise<Recommendation[]> {
  if (isButterbaseConfigured()) {
    const rows = await bbList<Record<string, unknown>>(
      "recommendations",
      `?user_id=eq.${user_id}&order=created_at.desc&limit=20`
    );
    return rows.map(rowToRecommendation);
  }

  return Array.from(getMemDB().recommendations.values())
    .filter((r) => r.user_id === user_id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

// ── XTrace local cache (always in-memory) ────────────────────────────────

export function saveXTraceMemory(memory: XTraceMemory): XTraceMemory {
  getMemDB().xtraceMemories.set(memory.id, memory);
  return memory;
}

export function getXTraceMemoriesByUser(user_id: string, limit = 10): XTraceMemory[] {
  return Array.from(getMemDB().xtraceMemories.values())
    .filter((m) => m.metadata.user_id === user_id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limit);
}

export function searchXTraceMemories(
  user_id: string,
  query: string,
  limit = 10
): XTraceMemory[] {
  const lq = query.toLowerCase();
  return Array.from(getMemDB().xtraceMemories.values())
    .filter(
      (m) =>
        m.metadata.user_id === user_id &&
        (m.content?.toLowerCase().includes(lq) ||
          (m.metadata.emotion_tag?.toLowerCase().includes(lq) ?? false) ||
          (m.metadata.mood_cluster?.toLowerCase().includes(lq) ?? false))
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limit);
}
