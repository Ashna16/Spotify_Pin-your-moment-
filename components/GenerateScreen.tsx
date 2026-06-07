"use client";

import { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Music2,
  Brain,
  ChevronRight,
  Zap,
  Disc3,
  MapPin,
  ExternalLink,
} from "lucide-react";
import { EmotionTrackSection, Playlist, PinnedMoment, SimilarTrackSuggestion } from "@/types";
import { EMOTION_META } from "@/lib/emotions";
import clsx from "clsx";

const PIPELINE_STEPS = [
  "Reading your pinned moments…",
  "Calling Last.fm for sonic matches…",
  "Finding tracks with similar frequency & texture…",
  "Matching suggestions to your pin emotions…",
  "Agent writing playlist narrative…",
  "Predicting peak moments in each track…",
  "Linking each song to a source pin…",
  "Saving to your library…",
];

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

interface GenerateScreenProps {
  userId: string;
  startPipeline: (name: string) => void;
  completePipeline: () => void;
  failPipeline: () => void;
}

export default function GenerateScreen({
  userId,
  startPipeline,
  completePipeline,
  failPipeline,
}: GenerateScreenProps) {
  const [loading, setLoading] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [moments, setMoments] = useState<PinnedMoment[]>([]);
  const [activeEmbed, setActiveEmbed] = useState<string | null>(null);
  const [embedLoading, setEmbedLoading] = useState(false);
  const [previewTrack, setPreviewTrack] = useState<string | null>(null);
  const previewPlayerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/moments?user_id=${userId}`)
      .then((r) => r.json())
      .then((d) => setMoments(d.moments ?? []))
      .catch(() => setMoments([]));
  }, [userId]);

  useEffect(() => {
    if (!previewTrack) return;
    const id = requestAnimationFrame(() => scrollToPreviewPlayer());
    return () => cancelAnimationFrame(id);
  }, [previewTrack, embedLoading, activeEmbed]);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    setPlaylist(null);
    setActiveEmbed(null);
    setStepIndex(0);
    startPipeline("playlist_generation_pipeline");

    const stepInterval = setInterval(() => {
      setStepIndex((i) => Math.min(i + 1, PIPELINE_STEPS.length - 1));
    }, 700);

    try {
      const res = await fetch("/api/pipelines/playlist-generation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId }),
      });
      clearInterval(stepInterval);
      if (!res.ok) throw new Error("Pipeline failed");
      const { playlist: generated } = await res.json();
      setPlaylist(generated);
      completePipeline();
    } catch {
      clearInterval(stepInterval);
      failPipeline();
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const emotionSections: EmotionTrackSection[] =
    playlist?.emotion_sections ??
    groupTracksByEmotion(playlist?.similar_tracks ?? []);

  const totalTracks = emotionSections.reduce((n, s) => n + s.tracks.length, 0);

  function renderTrackRow(
    track: SimilarTrackSuggestion,
    idx: number,
    meta: (typeof EMOTION_META)[keyof typeof EMOTION_META]
  ) {
    const predictedAt =
      track.predicted_like_timestamp_seconds ?? track.source_timestamp_seconds;
    const momentNote =
      track.predicted_moment_note ??
      `Peak moment around ${formatTime(predictedAt)} — echoes your pin in "${track.source_song_title}"`;

    return (
      <button
        key={track.id}
        onClick={() =>
          handlePreview(track.artist, track.title, track.id, predictedAt)
        }
        className={clsx(
          "flex items-start gap-4 px-3 py-3 rounded-md hover:bg-sp-hover transition-colors group text-left w-full",
          previewTrack === track.id && "bg-sp-hover"
        )}
      >
        <span className="text-sp-muted text-sm w-4 text-right shrink-0 mt-0.5">
          {idx + 1}
        </span>
        <div className="w-10 h-10 rounded bg-sp-card flex items-center justify-center shrink-0 text-lg group-hover:bg-[#333]">
          🎵
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sp-text text-sm font-medium truncate">{track.title}</p>
          <p className="text-sp-muted text-xs truncate">{track.artist}</p>

          <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-sp-green/20 text-sp-green font-semibold">
              {meta.emoji} You&apos;ll love it @ {formatTime(predictedAt)}
            </span>
            <span className="text-[10px] text-sp-green font-mono">
              {Math.round(track.similarity_match * 100)}% match
            </span>
          </div>

          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
            <span
              className={clsx(
                "inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full capitalize",
                meta.bg,
                "text-sp-text"
              )}
            >
              <MapPin className="w-2.5 h-2.5" />
              Pin @ {formatTime(track.source_timestamp_seconds)} in {track.source_song_title}
            </span>
          </div>

          <p className="text-sp-muted/70 text-[11px] mt-1">{momentNote}</p>

          <p className="text-sp-muted/60 text-xs mt-1 flex items-start gap-1">
            <ChevronRight className="w-3 h-3 shrink-0 mt-0.5" />
            {track.similarity_reason}
          </p>
        </div>
        <ExternalLink className="w-3.5 h-3.5 text-sp-muted opacity-0 group-hover:opacity-100 shrink-0 mt-1" />
      </button>
    );
  }

  function scrollToPreviewPlayer() {
    previewPlayerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handlePreview(
    artist: string,
    title: string,
    trackId: string,
    startSeconds?: number
  ) {
    setPreviewTrack(trackId);
    setEmbedLoading(true);
    setActiveEmbed(null);
    try {
      const params = new URLSearchParams({ artist, title });
      if (startSeconds && startSeconds > 0) {
        params.set("start", String(Math.floor(startSeconds)));
      }
      const res = await fetch(`/api/youtube/resolve?${params}`);
      const data = await res.json();
      if (data.embed_url) {
        setActiveEmbed(data.embed_url);
      } else if (data.watch_url) {
        window.open(data.watch_url, "_blank", "noopener,noreferrer");
      }
    } catch {
      /* ignore */
    } finally {
      setEmbedLoading(false);
    }
  }

  return (
    <div className="min-h-full">
      <div className="bg-gradient-to-b from-[#1DB954]/20 to-sp-base px-6 pt-6 pb-8">
        <h1 className="text-sp-text text-4xl font-black tracking-tight mb-2">Generate Playlist</h1>
        <p className="text-sp-muted text-sm max-w-lg">
          Finds songs with a similar sonic fingerprint to your pinned moments — same tune, tempo, and
          frequency — groups suggestions by pin emotion (energized, hopeful, etc.)
          with at least 5 tracks per section, and predicts when you&apos;ll feel each peak.
        </p>

        {moments.length > 0 ? (
          <div className="mt-4 flex flex-col gap-2">
            <p className="text-sp-muted text-xs uppercase tracking-widest font-semibold">
              Your pins seed the search
            </p>
            <div className="flex flex-wrap gap-2">
              {moments.slice(0, 6).map((m) => {
                const meta = EMOTION_META[m.emotion_tag];
                return (
                  <span
                    key={m.id}
                    className="text-xs px-3 py-1 rounded-full bg-[#282828] text-sp-muted flex items-center gap-1.5"
                  >
                    <span>{meta.emoji}</span>
                    <span>
                      {m.song?.title ?? "Track"} @ {formatTime(m.timestamp_seconds)}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="mt-4 text-yellow-400/90 text-sm flex items-center gap-2">
            <MapPin className="w-4 h-4 shrink-0" />
            Pin at least one moment on the Player tab first.
          </p>
        )}

        <button
          onClick={handleGenerate}
          disabled={loading || moments.length === 0}
          className={clsx(
            "mt-6 flex items-center gap-3 px-8 py-3.5 rounded-full font-bold text-sm transition-all",
            loading || moments.length === 0
              ? "bg-sp-green/30 text-black/40 cursor-not-allowed"
              : "bg-sp-green hover:bg-sp-green-hover text-black hover:scale-105 shadow-lg shadow-sp-green/20"
          )}
        >
          {loading ? (
            <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {loading ? "Finding similar tracks…" : "Generate from Pinned Moments"}
        </button>
      </div>

      <div className="px-6 pb-10 flex flex-col gap-6 max-w-2xl">
        {loading && (
          <div className="bg-sp-card rounded-lg p-5 animate-fade-in">
            <div className="flex items-center gap-3 mb-4">
              <Zap className="w-4 h-4 text-sp-green animate-pulse" />
              <span className="text-sp-text font-semibold text-sm">🚀 RocketRide Pipeline Running</span>
            </div>
            <div className="flex flex-col gap-2.5">
              {PIPELINE_STEPS.map((step, i) => (
                <div
                  key={step}
                  className={clsx(
                    "flex items-center gap-3 text-sm transition-all duration-300",
                    i < stepIndex
                      ? "text-sp-green"
                      : i === stepIndex
                      ? "text-sp-text"
                      : "text-sp-muted/40"
                  )}
                >
                  <span className="w-4 h-4 shrink-0 flex items-center justify-center">
                    {i < stepIndex ? "✓" : i === stepIndex ? (
                      <span className="w-3.5 h-3.5 border border-sp-green border-t-transparent rounded-full animate-spin block" />
                    ) : (
                      <span className="w-1 h-1 rounded-full bg-sp-muted/30 inline-block" />
                    )}
                  </span>
                  {step}
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400 text-sm">
            {error}
          </div>
        )}

        {playlist && (
          <div className="flex flex-col gap-5 animate-slide-up">
            <div className="bg-gradient-to-br from-[#1DB954]/15 to-sp-card rounded-lg p-5 border border-sp-green/20">
              <div className="flex items-center gap-2 mb-2">
                <Disc3 className="w-4 h-4 text-sp-green" />
                <span className="text-sp-green text-xs font-bold uppercase tracking-widest">
                  Sonic Match Playlist
                </span>
              </div>
              <h2 className="text-sp-text text-2xl font-black mb-3">{playlist.name}</h2>
              <p className="text-sp-muted text-sm leading-relaxed">{playlist.narrative}</p>
            </div>

            <div
              ref={previewPlayerRef}
              className={clsx(
                "scroll-mt-4",
                !(embedLoading || activeEmbed) && "min-h-0"
              )}
            >
            {(embedLoading || activeEmbed) && (
              <div className="aspect-video rounded-xl overflow-hidden shadow-2xl border border-white/5 bg-black flex items-center justify-center">
                {embedLoading ? (
                  <span className="text-sp-muted text-sm flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-sp-green/30 border-t-sp-green rounded-full animate-spin" />
                    Finding video…
                  </span>
                ) : (
                  <iframe
                    src={activeEmbed!}
                    title="Preview"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full"
                  />
                )}
              </div>
            )}
            </div>

            <div className="flex flex-col gap-6">
              <h3 className="text-sp-text font-bold text-sm uppercase tracking-widest flex items-center gap-2">
                <Music2 className="w-4 h-4 text-sp-muted" />
                By Your Pin Emotions · {totalTracks} tracks
              </h3>

              {emotionSections.map((section) => {
                const meta = EMOTION_META[section.emotion];
                return (
                  <div
                    key={section.emotion}
                    className={clsx(
                      "rounded-xl border border-white/5 overflow-hidden",
                      meta.bg.replace("/25", "/10")
                    )}
                  >
                    <div className="px-4 py-3 flex items-center justify-between border-b border-white/5">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{section.emoji}</span>
                        <div>
                          <p className="text-sp-text font-bold capitalize">{section.label}</p>
                          <p className="text-sp-muted text-[11px]">
                            {section.pin_count} pin{section.pin_count !== 1 ? "s" : ""} ·{" "}
                            {section.tracks.length} suggestions
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-0.5 p-1">
                      {section.tracks.map((track, idx) =>
                        renderTrackRow(track, idx, meta)
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {playlist.memory_citations && playlist.memory_citations.length > 0 && (
              <div className="bg-sp-card rounded-lg p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Brain className="w-4 h-4 text-sp-green/70" />
                  <span className="text-sp-text font-semibold text-sm">Memory context</span>
                </div>
                <div className="flex flex-col gap-2">
                  {playlist.memory_citations.map((cite, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-xs text-sp-muted bg-black/30 rounded-lg p-3"
                    >
                      <span className="text-sp-green shrink-0">▸</span>
                      <span>{cite}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function groupTracksByEmotion(tracks: SimilarTrackSuggestion[]): EmotionTrackSection[] {
  const map = new Map<string, SimilarTrackSuggestion[]>();
  for (const t of tracks.filter((x) => x.similarity_match > 0.5)) {
    const list = map.get(t.source_emotion) ?? [];
    list.push(t);
    map.set(t.source_emotion, list);
  }
  return Array.from(map.entries()).map(([emotion, sectionTracks]) => {
    const meta = EMOTION_META[emotion as keyof typeof EMOTION_META];
    return {
      emotion: emotion as EmotionTrackSection["emotion"],
      label: meta?.label ?? emotion,
      emoji: meta?.emoji ?? "🎵",
      pin_count: new Set(sectionTracks.map((t) => t.source_moment_id)).size,
      tracks: sectionTracks,
    };
  });
}
