"use client";

import { Play, Pause, Music2, MapPin } from "lucide-react";
import { Song } from "@/types";
import { EMOTION_META, SongPin } from "@/lib/emotions";
import YouTubePlayer from "./YouTubePlayer";
import clsx from "clsx";

const MOOD_GRADIENT: Record<string, string> = {
  calm:      "from-blue-900/60 to-sp-base",
  energized: "from-orange-900/60 to-sp-base",
  melancholy:"from-slate-800/60 to-sp-base",
  nostalgic: "from-purple-900/60 to-sp-base",
  hopeful:   "from-yellow-900/50 to-sp-base",
  peaceful:  "from-emerald-900/50 to-sp-base",
  anxious:   "from-red-900/60 to-sp-base",
};

const MOOD_PILL: Record<string, string> = {
  calm:      "bg-blue-500/20 text-blue-300",
  energized: "bg-orange-500/20 text-orange-300",
  melancholy:"bg-slate-500/20 text-slate-300",
  nostalgic: "bg-purple-500/20 text-purple-300",
  hopeful:   "bg-yellow-500/20 text-yellow-300",
  peaceful:  "bg-emerald-500/20 text-emerald-300",
  anxious:   "bg-red-500/20 text-red-300",
};

interface PlayerScreenProps {
  activeSong: Song | null;
  isPlaying: boolean;
  timestamp: number;
  songPins?: SongPin[];
  onPlayToggle: () => void;
  onPinClick?: () => void;
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function PlayerScreen({
  activeSong,
  isPlaying,
  timestamp,
  songPins = [],
  onPlayToggle,
  onPinClick,
}: PlayerScreenProps) {
  if (!activeSong) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[60vh] text-center px-8">
        <div className="w-32 h-32 rounded-full bg-sp-card flex items-center justify-center mb-8 shadow-2xl">
          <Music2 className="w-14 h-14 text-sp-muted/30" />
        </div>
        <h2 className="text-sp-text text-2xl font-bold mb-2">Choose something to play</h2>
        <p className="text-sp-muted text-sm">Select a track from the library on the left</p>
      </div>
    );
  }

  const gradient = MOOD_GRADIENT[activeSong.mood_cluster] ?? "from-zinc-800/60 to-sp-base";

  return (
    <div className={clsx("min-h-full bg-gradient-to-b", gradient)}>
      {/* Hero */}
      <div className="px-6 pt-6 pb-8 flex items-end gap-6">
        {/* Faux album art */}
        <div className="w-52 h-52 rounded-lg bg-[#282828] flex items-center justify-center shadow-2xl shrink-0 group">
          <span className="text-7xl transition-transform group-hover:scale-110">🎵</span>
        </div>

        <div>
          <p className="text-sp-text text-xs font-bold uppercase tracking-widest mb-2">Song</p>
          <h1 className="text-sp-text text-5xl font-black tracking-tight leading-tight mb-3">
            {activeSong.title}
          </h1>
          <p className="text-sp-text/80 text-lg font-semibold">{activeSong.artist}</p>

          <div className="flex items-center gap-3 mt-4">
            <span className={clsx("text-xs px-3 py-1 rounded-full font-medium capitalize", MOOD_PILL[activeSong.mood_cluster])}>
              {activeSong.mood_cluster}
            </span>
            <span className="text-sp-muted text-sm">·</span>
            <span className="text-sp-muted text-sm">{activeSong.tempo} BPM</span>
            <span className="text-sp-muted text-sm">·</span>
            <span className="text-sp-muted text-sm">{formatTime(activeSong.duration_seconds)}</span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="px-6 pb-4 flex items-center gap-4 flex-wrap">
        <button
          onClick={onPlayToggle}
          className="w-14 h-14 rounded-full bg-sp-green hover:bg-sp-green-hover flex items-center justify-center transition-all hover:scale-105 shadow-lg shadow-sp-green/30"
        >
          {isPlaying ? (
            <Pause className="w-6 h-6 text-black" fill="black" />
          ) : (
            <Play className="w-6 h-6 text-black ml-0.5" fill="black" />
          )}
        </button>
        <span className="text-sp-muted text-sm">
          {isPlaying
            ? `Playing · ${formatTime(timestamp)}`
            : "Press play to hear the song"}
        </span>
        {onPinClick && (
          <button
            onClick={onPinClick}
            className="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-full bg-sp-green hover:bg-sp-green-hover text-black text-sm font-bold transition-all hover:scale-105"
          >
            <MapPin className="w-4 h-4" />
            Pin at {formatTime(timestamp)}
          </button>
        )}
      </div>

      {/* Pin markers on timeline */}
      {activeSong.duration_seconds > 0 && songPins.length > 0 && (
        <div className="px-6 pb-3 max-w-2xl">
          <div className="relative h-2 bg-[#282828] rounded-full">
            {songPins.map((pin, i) => {
              const meta = EMOTION_META[pin.emotion];
              return (
                <div
                  key={`${pin.timestamp}-${i}`}
                  className={clsx(
                    "absolute -top-2.5 -translate-x-1/2 w-6 h-6 rounded-full flex items-center justify-center text-xs ring-2 ring-[#121212] shadow-lg",
                    meta.bg
                  )}
                  style={{
                    left: `${Math.min((pin.timestamp / activeSong.duration_seconds) * 100, 100)}%`,
                  }}
                  title={`${pin.emotion} at ${formatTime(pin.timestamp)}`}
                >
                  {meta.emoji}
                </div>
              );
            })}
          </div>
          <p className="text-sp-muted text-[10px] mt-2">
            {songPins.length} pin{songPins.length !== 1 ? "s" : ""} on this track
          </p>
        </div>
      )}

      {/* YouTube embed */}
      <div className="px-6 pb-8">
        <div className="w-full max-w-2xl aspect-video rounded-xl overflow-hidden shadow-2xl border border-white/5 bg-black">
          <YouTubePlayer
            videoId={activeSong.youtube_video_id}
            isPlaying={isPlaying}
            title={activeSong.title}
            className="w-full h-full"
          />
        </div>
      </div>

      {/* Audio features */}
      <div className="px-6 pb-10">
        <h3 className="text-sp-text font-bold text-base mb-4">Audio features</h3>
        <div className="grid grid-cols-3 gap-3 max-w-2xl">
          {[
            { label: "Energy", value: activeSong.energy, max: 1, color: "bg-orange-500" },
            { label: "Valence", value: activeSong.valence, max: 1, color: "bg-yellow-400" },
            { label: "Tempo", value: activeSong.tempo, max: 200, color: "bg-sp-green" },
          ].map(({ label, value, max, color }) => (
            <div key={label} className="bg-sp-card rounded-lg p-4">
              <p className="text-sp-muted text-xs mb-2">{label}</p>
              <p className="text-sp-text text-xl font-bold mb-2">
                {max === 1 ? value.toFixed(1) : value}
                {max !== 1 && <span className="text-sp-muted text-sm font-normal ml-1">bpm</span>}
              </p>
              <div className="h-1 bg-[#282828] rounded-full overflow-hidden">
                <div
                  className={clsx("h-full rounded-full", color)}
                  style={{ width: `${(value / max) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
