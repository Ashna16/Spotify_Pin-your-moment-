"use client";

import { useState, useEffect, useCallback } from "react";
import { Clock, MapPin, RefreshCw } from "lucide-react";
import { PinnedMoment, EmotionTag } from "@/types";
import EmotionChart from "./EmotionChart";
import LivingMemoryPanel from "./LivingMemoryPanel";
import clsx from "clsx";

const EMOTION_BADGES: Record<EmotionTag, { emoji: string; cls: string }> = {
  hopeful:   { emoji: "🌅", cls: "bg-yellow-500/15 text-yellow-300 border border-yellow-500/20" },
  anxious:   { emoji: "⚡", cls: "bg-red-500/15 text-red-300 border border-red-500/20" },
  nostalgic: { emoji: "🌙", cls: "bg-purple-500/15 text-purple-300 border border-purple-500/20" },
  energized: { emoji: "🔥", cls: "bg-orange-500/15 text-orange-300 border border-orange-500/20" },
  melancholy:{ emoji: "🌧️", cls: "bg-slate-500/15 text-slate-300 border border-slate-500/20" },
  peaceful:  { emoji: "🌿", cls: "bg-emerald-500/15 text-emerald-300 border border-emerald-500/20" },
  loved:     { emoji: "❤️", cls: "bg-pink-500/15 text-pink-300 border border-pink-500/20" },
};

const MOOD_STRIPE: Record<string, string> = {
  calm:      "border-l-blue-400",
  energized: "border-l-orange-400",
  melancholy:"border-l-slate-400",
  nostalgic: "border-l-purple-400",
  hopeful:   "border-l-yellow-400",
  peaceful:  "border-l-emerald-400",
  anxious:   "border-l-red-400",
};

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

interface MomentsScreenProps {
  userId: string;
  refreshTick: number;
}

export default function MomentsScreen({ userId, refreshTick }: MomentsScreenProps) {
  const [moments, setMoments] = useState<PinnedMoment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMoments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/moments?user_id=${userId}`);
      const { moments: data } = await res.json();
      setMoments(data ?? []);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { fetchMoments(); }, [fetchMoments, refreshTick]);

  const grouped: Record<string, PinnedMoment[]> = {};
  moments.forEach((m) => {
    const cluster = m.song?.mood_cluster ?? "unknown";
    if (!grouped[cluster]) grouped[cluster] = [];
    grouped[cluster].push(m);
  });

  return (
    <div className="flex min-h-full">
      {/* Timeline */}
      <div className="flex-1 overflow-y-auto px-6 pb-10 min-w-0">
        {/* Header */}
        <div className="bg-gradient-to-b from-purple-900/50 to-sp-base -mx-6 px-6 pt-6 pb-8 mb-6">
          <h1 className="text-sp-text text-4xl font-black tracking-tight mb-1">My Moments</h1>
          <p className="text-sp-muted text-sm">
            {moments.length === 0
              ? "No moments pinned yet"
              : `${moments.length} pinned moment${moments.length !== 1 ? "s" : ""}`}
          </p>
        </div>

        {/* Emotional Journey */}
        <section className="bg-sp-card rounded-lg p-5 mb-6 hover:bg-sp-hover transition-colors">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sp-text font-bold text-base">Emotional Journey</h2>
            <button
              onClick={fetchMoments}
              className="p-2 rounded-full hover:bg-[#282828] text-sp-muted hover:text-sp-text transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <EmotionChart moments={moments} />
        </section>

        {/* Moment cards */}
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-6 h-6 border-2 border-sp-green border-t-transparent rounded-full animate-spin" />
          </div>
        ) : moments.length === 0 ? (
          <div className="text-center py-20">
            <MapPin className="w-12 h-12 mx-auto mb-4 text-sp-muted/30" />
            <p className="text-sp-text font-semibold mb-1">No moments yet</p>
            <p className="text-sp-muted text-sm">Head to Player and pin your first moment</p>
          </div>
        ) : (
          Object.entries(grouped).map(([cluster, clusterMoments]) => (
            <div key={cluster} className="mb-8">
              <h3 className="text-sp-text font-bold text-sm uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-sp-green" />
                {cluster}
                <span className="text-sp-muted font-normal normal-case tracking-normal ml-1">
                  · {clusterMoments.length}
                </span>
              </h3>

              <div className="flex flex-col gap-3">
                {clusterMoments.map((moment) => {
                  const badge = EMOTION_BADGES[moment.emotion_tag] ?? EMOTION_BADGES.nostalgic;
                  const stripe = MOOD_STRIPE[cluster] ?? "border-l-white/20";

                  return (
                    <div
                      key={moment.id}
                      className={clsx(
                        "bg-sp-card hover:bg-sp-hover rounded-lg p-4 border-l-4 transition-colors animate-fade-in",
                        stripe
                      )}
                    >
                      <div className="flex items-start gap-4">
                        <div className="flex-1 min-w-0">
                          {/* Song + timestamp */}
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div>
                              <span className="text-sp-text font-semibold text-sm">
                                {moment.song?.title ?? "Unknown"}
                              </span>
                              <span className="text-sp-muted text-sm"> · {moment.song?.artist}</span>
                            </div>
                            <div className="flex items-center gap-1 text-sp-muted text-xs shrink-0">
                              <Clock className="w-3 h-3" />
                              <span className="font-mono">{formatTime(moment.timestamp_seconds)}</span>
                            </div>
                          </div>

                          {/* Emotion + date */}
                          <div className="flex items-center gap-2 mb-2">
                            <span className={clsx("text-xs px-2 py-0.5 rounded-full capitalize", badge.cls)}>
                              {badge.emoji} {moment.emotion_tag}
                            </span>
                            <span className="text-sp-muted text-xs">
                              {new Date(moment.created_at).toLocaleDateString()}
                            </span>
                          </div>

                          {/* Note */}
                          {moment.note && (
                            <p className="text-sp-muted text-sm italic mb-3">&ldquo;{moment.note}&rdquo;</p>
                          )}

                          {/* AI moment profile */}
                          {moment.moment_profile ? (
                            <div className="bg-black/30 rounded-lg p-3 border-l-2 border-sp-green/30">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sp-green text-xs font-semibold">AI Profile</span>
                                <span className="text-sp-muted text-xs">
                                  intensity {moment.moment_profile.intensity}/10
                                </span>
                              </div>
                              <p className="text-sp-muted text-xs leading-relaxed mb-2">
                                {moment.moment_profile.mood_description}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {moment.moment_profile.keywords?.map((kw) => (
                                  <span
                                    key={kw}
                                    className="text-xs px-2 py-0.5 bg-sp-green/10 text-sp-green/80 rounded-full border border-sp-green/20"
                                  >
                                    {kw}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-sp-muted text-xs">
                              <div className="w-3 h-3 border border-sp-muted/30 border-t-sp-green rounded-full animate-spin" />
                              Processing…
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Living Memory panel */}
      <aside className="w-72 shrink-0 px-4 pb-6 pt-0 overflow-y-auto border-l border-[#282828]">
        <div className="sticky top-0 bg-sp-base pt-6 pb-3 z-10">
          <h3 className="text-sp-text font-bold text-sm">🧠 Living Memory</h3>
          <p className="text-sp-muted text-xs mt-0.5">XTrace · updates every 5s</p>
        </div>
        <LivingMemoryPanel userId={userId} />
      </aside>
    </div>
  );
}
