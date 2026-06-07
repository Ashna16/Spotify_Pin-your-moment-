export type MoodCluster =
  | "calm"
  | "energized"
  | "melancholy"
  | "nostalgic"
  | "hopeful"
  | "peaceful"
  | "anxious";

export type EmotionTag =
  | "hopeful"
  | "anxious"
  | "nostalgic"
  | "energized"
  | "melancholy"
  | "peaceful"
  | "loved";

export interface User {
  id: string;
  display_name: string;
  created_at: string;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  youtube_video_id: string;
  energy: number;
  valence: number;
  tempo: number;
  mood_cluster: MoodCluster;
  duration_seconds: number;
}

export interface MomentProfile {
  primary_emotion: string;
  intensity: number;
  mood_description: string;
  keywords: string[];
  memory_summary: string;
  lastfm_seed_tags?: string[];
}

export interface PinnedMoment {
  id: string;
  user_id: string;
  song_id: string;
  timestamp_seconds: number;
  emotion_tag: EmotionTag;
  note: string;
  moment_profile: MomentProfile | null;
  xtrace_memory_id: string | null;
  created_at: string;
  song?: Song;
}

export interface XTraceEpisode {
  id: string;   // "session_{user_id}_{date}_{30min-bucket}"
  label: string; // "Listening session — {song_title} area, {date}"
}

export interface XTraceMemory {
  id: string;
  content: string;
  episode: XTraceEpisode;
  metadata: {
    song_id: string;
    artist: string;
    emotion_tag: string;
    timestamp_seconds: number;
    mood_cluster: string;
    user_id: string;
  };
  created_at: string;
}

export interface RecommendedSong {
  id: string;
  user_id: string;
  title: string;
  artist: string;
  similarity_reason: string;
  source_moment_id: string;
  mood_cluster: MoodCluster;
  embed_url: string;
  created_at: string;
}

export interface Recommendation {
  id: string;
  user_id: string;
  playlist_name: string;
  narrative: string;
  recommendations: RecommendedSong[];
  memory_citations: string[];
  created_at: string;
}

export interface EmotionTrackSection {
  emotion: EmotionTag;
  label: string;
  emoji: string;
  pin_count: number;
  tracks: SimilarTrackSuggestion[];
}

export interface SimilarTrackSuggestion {
  id: string;
  title: string;
  artist: string;
  embed_url: string;
  similarity_match: number;
  source_moment_id: string;
  source_song_title: string;
  source_song_artist: string;
  source_timestamp_seconds: number;
  source_song_duration_seconds?: number;
  predicted_like_timestamp_seconds: number;
  predicted_moment_note: string;
  source_emotion: EmotionTag;
  similarity_reason: string;
  playcount?: number;
}

export interface Playlist {
  id: string;
  user_id: string;
  name: string;
  narrative: string;
  song_ids: string[];
  seeded_from_moment_ids: string[];
  created_at: string;
  why_each_song?: { song_id: string; reason: string }[];
  memory_citations?: string[];
  similar_tracks?: SimilarTrackSuggestion[];
  emotion_sections?: EmotionTrackSection[];
  songs?: Song[];
}
