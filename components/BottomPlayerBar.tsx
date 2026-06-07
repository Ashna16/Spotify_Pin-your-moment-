"use client";

import { Play, Pause, SkipBack, SkipForward, MapPin, Volume2, Zap } from "lucide-react";
import { Song } from "@/types";
import { EMOTION_META, SongPin } from "@/lib/emotions";
import clsx from "clsx";

interface BottomPlayerBarProps {
  activeSong: Song | null;
  timestamp: number;
  isPlaying: boolean;
  pipelineStatus: string | null;
  songPins?: SongPin[];
  pinHint?: string | null;
  onPlayToggle: () => void;
  onPinClick: () => void;
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function BottomPlayerBar({
  activeSong,
  timestamp,
  isPlaying,
  pipelineStatus,
  songPins = [],
  pinHint,
  onPlayToggle,
  onPinClick,
}: BottomPlayerBarProps) {
  const progress = activeSong
    ? Math.min((timestamp / activeSong.duration_seconds) * 100, 100)
    : 0;

  return (
    <div className="h-[90px] bg-sp-bar border-t border-sp-bar-border flex items-center px-4 gap-4 shrink-0">
      {/* Left — song info + pin chips */}
      <div className="w-[30%] flex items-center gap-3 min-w-0">
        {activeSong ? (
          <>
            <div className="w-14 h-14 rounded bg-[#282828] flex items-center justify-center shrink-0 shadow-lg relative">
              <span className="text-2xl">🎵</span>
              {songPins.length > 0 && (
                <div className="absolute -top-1 -right-1 flex -space-x-1">
                  {songPins.slice(-3).map((pin, i) => (
                    <span
                      key={`${pin.timestamp}-${i}`}
                      className={clsx(
                        "w-5 h-5 rounded-full flex items-center justify-center text-[10px] ring-1 ring-[#121212]",
                        EMOTION_META[pin.emotion].bg
                      )}
                      title={`${pin.emotion} at ${formatTime(pin.timestamp)}`}
                    >
                      {EMOTION_META[pin.emotion].emoji}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sp-text text-sm font-medium truncate">{activeSong.title}</p>
              <p className="text-sp-muted text-xs truncate mt-0.5">{activeSong.artist}</p>
              {songPins.length > 0 && (
                <p className="text-sp-muted text-[10px] mt-0.5 truncate">
                  {songPins.length} pin{songPins.length !== 1 ? "s" : ""} on this track
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="w-14 h-14 rounded bg-[#282828] flex items-center justify-center shrink-0 opacity-40">
            <span className="text-2xl">🎵</span>
          </div>
        )}
      </div>

      {/* Center — controls */}
      <div className="flex-1 flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-6">
          <button className="text-sp-muted hover:text-sp-text transition-colors">
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            onClick={activeSong ? onPlayToggle : undefined}
            className={clsx(
              "w-8 h-8 rounded-full flex items-center justify-center transition-all",
              activeSong
                ? "bg-sp-text hover:scale-105 text-black"
                : "bg-sp-text/30 text-black/40 cursor-default"
            )}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" fill="currentColor" />
            ) : (
              <Play className="w-4 h-4 ml-0.5" fill="currentColor" />
            )}
          </button>

          <button className="text-sp-muted hover:text-sp-text transition-colors">
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* Progress bar with emotion pins */}
        <div className="w-full max-w-sm flex items-center gap-2">
          <span className="text-sp-muted text-[10px] font-mono w-8 text-right shrink-0">
            {formatTime(timestamp)}
          </span>
          <div className="flex-1 h-1 bg-[#4d4d4d] rounded-full overflow-visible relative group cursor-pointer">
            <div
              className="h-full bg-sp-muted group-hover:bg-sp-green rounded-full transition-colors"
              style={{ width: `${progress}%` }}
            />
            {activeSong &&
              songPins.map((pin, i) => {
                const meta = EMOTION_META[pin.emotion];
                return (
                  <div
                    key={`${pin.timestamp}-${pin.emotion}-${i}`}
                    className={clsx(
                      "absolute -top-3 -translate-x-1/2 z-10 w-5 h-5 rounded-full flex items-center justify-center text-[11px] ring-1 shadow-md animate-fade-in",
                      meta.bg,
                      meta.ring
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
          <span className="text-sp-muted text-[10px] font-mono w-8 shrink-0">
            {activeSong ? formatTime(activeSong.duration_seconds) : "0:00"}
          </span>
        </div>
      </div>

      {/* Right — pin chips + button */}
      <div className="w-[30%] flex items-center justify-end gap-3">
        {pipelineStatus && (
          <div className="flex items-center gap-2 bg-[#282828] rounded-full px-3 py-1.5 animate-fade-in max-w-[160px]">
            <Zap className="w-3 h-3 text-sp-green animate-pulse shrink-0" />
            <span className="text-sp-muted text-[11px] truncate">{pipelineStatus}</span>
          </div>
        )}

        {songPins.length > 0 && (
          <div className="hidden sm:flex items-center gap-1">
            {songPins.slice(-4).map((pin, i) => (
              <div
                key={`chip-${pin.timestamp}-${i}`}
                className={clsx(
                  "flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium capitalize ring-1",
                  EMOTION_META[pin.emotion].bg,
                  EMOTION_META[pin.emotion].ring,
                  "text-sp-text"
                )}
                title={`${formatTime(pin.timestamp)}`}
              >
                <span>{EMOTION_META[pin.emotion].emoji}</span>
                <span className="text-sp-muted">{formatTime(pin.timestamp)}</span>
              </div>
            ))}
          </div>
        )}

        <Volume2 className="w-4 h-4 text-sp-muted hidden md:block" />

        <div className="flex flex-col items-end gap-1">
          {pinHint && (
            <span className="text-[10px] text-yellow-400 animate-fade-in">{pinHint}</span>
          )}
          <button
            onClick={onPinClick}
            className={clsx(
              "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all",
              activeSong
                ? "bg-sp-green hover:bg-sp-green-hover text-black hover:scale-105"
                : "bg-sp-green/20 text-sp-green/40"
            )}
          >
            <MapPin className="w-3.5 h-3.5" />
            Pin Moment
          </button>
        </div>
      </div>
    </div>
  );
}
