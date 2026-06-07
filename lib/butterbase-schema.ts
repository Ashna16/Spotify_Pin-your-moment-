/** Declarative Butterbase schema for DropPoint. */
export const DROPPOINT_SCHEMA = {
  schema: {
    tables: {
      users: {
        columns: {
          id: { type: "uuid", primaryKey: true, default: "gen_random_uuid()" },
          display_name: { type: "text", nullable: false },
          created_at: { type: "timestamptz", default: "now()" },
        },
      },
      songs: {
        _seed: true,
        columns: {
          id: { type: "uuid", primaryKey: true },
          title: { type: "text", nullable: false },
          artist: { type: "text", nullable: false },
          youtube_video_id: { type: "text", nullable: false },
          energy: { type: "float8", nullable: false },
          valence: { type: "float8", nullable: false },
          tempo: { type: "integer", nullable: false },
          mood_cluster: { type: "text", nullable: false },
          duration_seconds: { type: "integer", nullable: false },
        },
      },
      pinned_moments: {
        columns: {
          id: { type: "uuid", primaryKey: true, default: "gen_random_uuid()" },
          user_id: { type: "uuid", nullable: false },
          song_id: { type: "uuid", nullable: false },
          timestamp_seconds: { type: "integer", nullable: false },
          emotion_tag: { type: "text", nullable: false },
          note: { type: "text" },
          moment_profile: { type: "jsonb" },
          xtrace_memory_id: { type: "text" },
          created_at: { type: "timestamptz", default: "now()" },
        },
        indexes: {
          idx_moments_user: { columns: ["user_id"] },
        },
      },
      playlists: {
        columns: {
          id: { type: "uuid", primaryKey: true, default: "gen_random_uuid()" },
          user_id: { type: "uuid", nullable: false },
          name: { type: "text", nullable: false },
          narrative: { type: "text" },
          song_ids: { type: "jsonb", nullable: false, default: "'[]'::jsonb" },
          seeded_from_moment_ids: { type: "jsonb", default: "'[]'::jsonb" },
          why_each_song: { type: "jsonb" },
          memory_citations: { type: "jsonb" },
          similar_tracks: { type: "jsonb", default: "'[]'::jsonb" },
          xtrace_artifact_id: { type: "text" },
          created_at: { type: "timestamptz", default: "now()" },
        },
      },
      recommendations: {
        columns: {
          id: { type: "uuid", primaryKey: true, default: "gen_random_uuid()" },
          user_id: { type: "uuid", nullable: false },
          playlist_name: { type: "text", nullable: false },
          narrative: { type: "text" },
          recommendations: { type: "jsonb", nullable: false, default: "'[]'::jsonb" },
          memory_citations: { type: "jsonb", default: "'[]'::jsonb" },
          xtrace_artifact_id: { type: "text" },
          created_at: { type: "timestamptz", default: "now()" },
        },
      },
    },
  },
  name: "droppoint_initial_schema",
} as const;
