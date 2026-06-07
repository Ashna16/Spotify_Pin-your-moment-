"use client";

import { useState, useEffect } from "react";
import { Radio, Brain, Zap, ExternalLink, ChevronRight, RefreshCw, Music2 } from "lucide-react";
import { Recommendation } from "@/types";
import clsx from "clsx";

const MOOD_GRADIENT: Record<string, string> = {
  calm:       "from-blue-900/40",
  energized:  "from-orange-900/40",
  melancholy: "from-slate-800/40",
  nostalgic:  "from-purple-900/40",
  hopeful:    "from-yellow-900/30",
  peaceful:   "from-emerald-900/30",
  anxious:    "from-red-900/40",
  loved:      "from-pink-900/40",
};

const MOOD_PILL: Record<string, string> = {
  calm:       "bg-blue-500/20 text-blue-300",
  energized:  "bg-orange-500/20 text-orange-300",
  melancholy: "bg-slate-500/20 text-slate-300",
  nostalgic:  "bg-purple-500/20 text-purple-300",
  hopeful:    "bg-yellow-500/20 text-yellow-300",
  peaceful:   "bg-emerald-500/20 text-emerald-300",
  anxious:    "bg-red-500/20 text-red-300",
  loved:      "bg-pink-500/20 text-pink-300",
};

const PIPELINE_STEPS = [
  "Querying XTrace memory store…",
  "Loading your top pinned moments…",
  "Calling Last.fm · getSimilar (parallel)…",
  "Building YouTube embed URLs…",
  "Agent is analysing your emotional fingerprint…",
  "Writing similarity explanations…",
  "Saving to recommended_songs…",
];

interface DiscoverScreenProps {
  userId: string;
  refreshTick?: number;
  startPipeline: (name: string) => void;
  completePipeline: () => void;
  failPipeline: () => void;
}

function pickBestRecommendation(
  recommendations: Recommendation[],
  pinCount: number
): Recommendation | null {
  if (!recommendations?.length) return null;
  const withTracks = recommendations.find((r) => r.recommendations?.length > 0);
  if (withTracks) return withTracks;
  if (pinCount > 0) return null;
  return recommendations[0];
}

export default function DiscoverScreen({
  userId,
  refreshTick = 0,
  startPipeline,
  completePipeline,
  failPipeline,
}: DiscoverScreenProps) {
  const [loading, setLoading]       = useState(false);
  const [stepIndex, setStepIndex]   = useState(0);
  const [recommendation, setRec]    = useState<Recommendation | null>(null);
  const [history, setHistory]       = useState<Recommendation[]>([]);
  const [error, setError]           = useState<string | null>(null);
  const [activeEmbed, setActiveEmbed] = useState<string | null>(null);
  const [resolvedUrls, setResolvedUrls] = useState<Record<string, string>>({});
  const [embedLoadingId, setEmbedLoadingId] = useState<string | null>(null);
  const [pinCount, setPinCount] = useState(0);

  async function openPreview(rec: { id: string; artist: string; title: string; embed_url?: string }) {
    setActiveEmbed(rec.id);
    if (resolvedUrls[rec.id]) return;
    if (rec.embed_url?.includes("/embed/") && !rec.embed_url.includes("listType=search")) {
      setResolvedUrls((prev) => ({ ...prev, [rec.id]: rec.embed_url! }));
      return;
    }
    setEmbedLoadingId(rec.id);
    try {
      const params = new URLSearchParams({ artist: rec.artist, title: rec.title });
      const res = await fetch(`/api/youtube/resolve?${params}`);
      const data = await res.json();
      if (data.embed_url) {
        setResolvedUrls((prev) => ({ ...prev, [rec.id]: data.embed_url }));
      }
    } catch {
      /* ignore */
    } finally {
      setEmbedLoadingId(null);
    }
  }

  useEffect(() => {
    if (!userId) return;

    Promise.all([
      fetch(`/api/moments?user_id=${userId}`).then((r) => r.json()),
      fetch(`/api/recommendations?user_id=${userId}`).then((r) => r.json()),
    ])
      .then(([momentsData, recData]) => {
        const count = momentsData.moments?.length ?? 0;
        setPinCount(count);
        const recommendations: Recommendation[] = recData.recommendations ?? [];
        if (recommendations.length > 0) setHistory(recommendations);
        setRec(pickBestRecommendation(recommendations, count));
      })
      .catch(() => {
        setPinCount(0);
        setRec(null);
      });
  }, [userId, refreshTick]);

  async function handleDiscover() {
    setLoading(true);
    setError(null);
    setActiveEmbed(null);
    setStepIndex(0);
    startPipeline("recommendation_pipeline");

    const stepInterval = setInterval(() => {
      setStepIndex((i) => Math.min(i + 1, PIPELINE_STEPS.length - 1));
    }, 600);

    try {
      const res = await fetch("/api/pipelines/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId }),
      });
      clearInterval(stepInterval);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Pipeline failed");
      const rec = data.recommendation ?? {
        id: data.recommendation_id,
        user_id: userId,
        playlist_name: data.playlist_name,
        narrative: data.narrative,
        recommendations: data.recommendations,
        memory_citations: data.memory_citations,
        created_at: new Date().toISOString(),
      };
      setRec(rec);
      setHistory((h) => [rec, ...h]);
      completePipeline();
    } catch {
      clearInterval(stepInterval);
      failPipeline();
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const dominantMood =
    recommendation?.recommendations?.[0]?.mood_cluster ?? "nostalgic";
  const gradient = MOOD_GRADIENT[dominantMood] ?? "from-zinc-800/40";

  return (
    <div className="min-h-full">
      {/* Hero header */}
      <div className={clsx("bg-gradient-to-b to-sp-base px-6 pt-6 pb-8", gradient)}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-[#1DB954]/20 flex items-center justify-center">
            <Radio className="w-5 h-5 text-sp-green" />
          </div>
          <div>
            <h1 className="text-sp-text text-4xl font-black tracking-tight">Discover</h1>
            <p className="text-sp-muted text-sm">
              Last.fm × XTrace × Claude · finds tracks that match your emotional fingerprint
            </p>
          </div>
        </div>

        {pinCount === 0 ? (
          <p className="mt-3 text-yellow-400/90 text-sm">
            Pin at least one moment on the Player tab first.
          </p>
        ) : (
          <p className="mt-3 text-sp-muted text-sm">
            {pinCount} pinned moment{pinCount !== 1 ? "s" : ""} ready — hit Discover to find similar tracks.
          </p>
        )}

        <button
          onClick={handleDiscover}
          disabled={loading || pinCount === 0}
          className={clsx(
            "mt-4 flex items-center gap-3 px-7 py-3 rounded-full font-bold text-sm transition-all",
            loading || pinCount === 0
              ? "bg-sp-green/30 text-black/40 cursor-not-allowed"
              : "bg-sp-green hover:bg-sp-green-hover text-black hover:scale-105 shadow-lg shadow-sp-green/20"
          )}
        >
          {loading ? (
            <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
          ) : (
            <Radio className="w-4 h-4" />
          )}
          {loading ? "Discovering…" : recommendation ? "Re-discover" : "Discover Tracks"}
          {!loading && <RefreshCw className="w-3.5 h-3.5 opacity-60" />}
        </button>
      </div>

      <div className="px-6 pb-10 flex flex-col gap-6 max-w-3xl">
        {/* Pipeline progress */}
        {loading && (
          <div className="bg-sp-card rounded-lg p-5 border border-sp-green/10 animate-fade-in">
            <div className="flex items-center gap-3 mb-4">
              <Zap className="w-4 h-4 text-sp-green animate-pulse" />
              <span className="text-sp-text font-semibold text-sm">
                🚀 recommendation_pipeline running
              </span>
            </div>
            <div className="flex flex-col gap-2.5">
              {PIPELINE_STEPS.map((step, i) => (
                <div
                  key={step}
                  className={clsx(
                    "flex items-center gap-3 text-sm transition-all duration-300",
                    i < stepIndex  ? "text-sp-green"
                    : i === stepIndex ? "text-sp-text"
                    : "text-sp-muted/40"
                  )}
                >
                  <span className="w-4 h-4 shrink-0 flex items-center justify-center text-xs">
                    {i < stepIndex ? "✓"
                      : i === stepIndex
                        ? <span className="w-3.5 h-3.5 border border-sp-green border-t-transparent rounded-full animate-spin block" />
                        : <span className="w-1 h-1 rounded-full bg-sp-muted/30 inline-block" />}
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

        {/* Results */}
        {recommendation && !loading && recommendation.recommendations.length > 0 && (
          <div className="flex flex-col gap-5 animate-slide-up">
            {/* Narrative */}
            <div className="bg-sp-card rounded-lg p-5 border border-[#282828]">
              <div className="flex items-center gap-2 mb-2">
                <Brain className="w-4 h-4 text-sp-green/70" />
                <span className="text-sp-green text-xs font-bold uppercase tracking-widest">
                  AI Narrative
                </span>
              </div>
              <h2 className="text-sp-text text-xl font-black mb-2">
                {recommendation.playlist_name}
              </h2>
              <p className="text-sp-muted text-sm leading-relaxed">
                {recommendation.narrative}
              </p>
            </div>

            {/* Track grid */}
            {recommendation.recommendations.length > 0 ? (
              <div>
                <h3 className="text-sp-text font-bold text-sm uppercase tracking-widest mb-3 flex items-center gap-2">
                  <Music2 className="w-4 h-4 text-sp-muted" />
                  Recommended Tracks · {recommendation.recommendations.length}
                  <span className="text-sp-muted/50 font-normal normal-case tracking-normal text-xs ml-1">
                    via Last.fm
                  </span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {recommendation.recommendations.map((rec, idx) => {
                    const isActive = activeEmbed === rec.id;
                    return (
                      <div
                        key={rec.id}
                        className={clsx(
                          "bg-sp-card rounded-lg overflow-hidden border transition-all",
                          isActive
                            ? "border-sp-green/40 shadow-lg shadow-sp-green/5"
                            : "border-[#282828] hover:border-[#3e3e3e]"
                        )}
                      >
                        {/* Track header */}
                        <div className="flex items-start gap-3 p-4">
                          <div className="w-10 h-10 rounded bg-[#282828] flex items-center justify-center shrink-0 text-lg">
                            🎵
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sp-text text-sm font-semibold truncate">
                              {rec.title}
                            </p>
                            <p className="text-sp-muted text-xs truncate mt-0.5">
                              {rec.artist}
                            </p>
                            <div className="flex items-center gap-2 mt-1.5">
                              <span
                                className={clsx(
                                  "text-[10px] px-1.5 py-0.5 rounded-full capitalize",
                                  MOOD_PILL[rec.mood_cluster]
                                )}
                              >
                                {rec.mood_cluster}
                              </span>
                            </div>
                          </div>
                          <span className="text-sp-muted/40 text-xs shrink-0">
                            #{idx + 1}
                          </span>
                        </div>

                        {/* Similarity reason */}
                        <div className="px-4 pb-3 flex items-start gap-1.5">
                          <ChevronRight className="w-3 h-3 text-sp-green shrink-0 mt-0.5" />
                          <p className="text-sp-muted text-xs leading-relaxed">
                            {rec.similarity_reason}
                          </p>
                        </div>

                        {/* YouTube embed (expandable) */}
                        {isActive ? (
                          <div className="aspect-video w-full bg-black flex items-center justify-center">
                            {embedLoadingId === rec.id && !resolvedUrls[rec.id] ? (
                              <span className="text-sp-muted text-xs">Finding video…</span>
                            ) : resolvedUrls[rec.id] ? (
                              <iframe
                                src={resolvedUrls[rec.id]}
                                title={`${rec.title} - ${rec.artist}`}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                                className="w-full h-full"
                              />
                            ) : (
                              <span className="text-sp-muted text-xs">No embed found — use Open link</span>
                            )}
                          </div>
                        ) : (
                          <div className="px-4 pb-4 flex items-center gap-3">
                            <button
                              onClick={() => openPreview(rec)}
                              className="flex items-center gap-2 text-xs text-sp-green hover:text-sp-green-hover font-semibold transition-colors"
                            >
                              ▶ Preview on YouTube
                            </button>
                            <a
                              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(rec.artist + " " + rec.title)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-xs text-sp-muted hover:text-sp-text transition-colors ml-auto"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Open
                            </a>
                          </div>
                        )}

                        {isActive && (
                          <button
                            onClick={() => setActiveEmbed(null)}
                            className="w-full py-2 text-sp-muted text-xs hover:text-sp-text transition-colors border-t border-[#282828]"
                          >
                            Collapse
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-center py-10 text-sp-muted text-sm">
                <Music2 className="w-10 h-10 mx-auto mb-3 opacity-20" />
                {pinCount > 0
                  ? "No similar tracks found this run — try Re-discover or add more pins."
                  : "Pin some moments first — the engine needs your taste data!"}
              </div>
            )}

            {/* Memory citations */}
            {recommendation.memory_citations.length > 0 && (
              <div className="bg-sp-card rounded-lg p-5 border border-[#282828]">
                <div className="flex items-center gap-2 mb-3">
                  <Brain className="w-4 h-4 text-sp-green/60" />
                  <span className="text-sp-muted font-semibold text-sm">
                    XTrace memories that influenced this
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  {recommendation.memory_citations.map((cite, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-xs text-sp-muted bg-black/20 rounded-lg p-3"
                    >
                      <span className="text-sp-green shrink-0 font-mono">[{i + 1}]</span>
                      <span>{cite}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* History */}
            {history.length > 1 && (
              <div className="border-t border-[#282828] pt-5">
                <h3 className="text-sp-muted text-xs font-semibold uppercase tracking-widest mb-3">
                  Previous Discoveries
                </h3>
                <div className="flex flex-col gap-2">
                  {history.slice(1, 4).map((h) => (
                    <button
                      key={h.id}
                      onClick={() => setRec(h)}
                      className={clsx(
                        "flex items-center justify-between px-4 py-3 rounded-lg text-sm transition-colors text-left",
                        recommendation.id === h.id
                          ? "bg-sp-hover text-sp-text"
                          : "hover:bg-sp-hover/60 text-sp-muted hover:text-sp-text"
                      )}
                    >
                      <span className="font-medium truncate">{h.playlist_name}</span>
                      <span className="text-sp-muted/50 text-xs shrink-0 ml-2">
                        {new Date(h.created_at).toLocaleDateString()}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {pinCount > 0 && !loading && (!recommendation || recommendation.recommendations.length === 0) && (
          <div className="text-center py-16 bg-sp-card rounded-xl border border-[#282828]">
            <Radio className="w-12 h-12 mx-auto mb-4 text-sp-green/40" />
            <p className="text-sp-text font-semibold mb-2">Ready to discover from your pins</p>
            <p className="text-sp-muted text-sm max-w-sm mx-auto mb-4">
              You have {pinCount} pinned moment{pinCount !== 1 ? "s" : ""}. Tap{" "}
              <strong className="text-sp-text">Discover Tracks</strong> to find similar music via Last.fm.
            </p>
          </div>
        )}

        {/* Empty state (never run before) */}
        {pinCount === 0 && !recommendation && !loading && (
          <div className="text-center py-20">
            <Radio className="w-14 h-14 mx-auto mb-5 text-sp-muted/20" />
            <p className="text-sp-text font-semibold text-lg mb-2">
              Discover music that fits your soul
            </p>
            <p className="text-sp-muted text-sm max-w-sm mx-auto">
              Hit &ldquo;Discover Tracks&rdquo; and the agent will query Last.fm for tracks similar to your pinned moments, then explain why each one matches your emotional fingerprint.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
