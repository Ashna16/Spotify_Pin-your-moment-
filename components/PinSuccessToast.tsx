"use client";

import { MapPin, X } from "lucide-react";
import { EmotionTag } from "@/types";

const EMOTION_EMOJI: Record<EmotionTag, string> = {
  hopeful: "🌅",
  anxious: "⚡",
  nostalgic: "🌙",
  energized: "🔥",
  melancholy: "🌧️",
  peaceful: "🌿",
  loved: "❤️",
};

interface PinSuccessToastProps {
  songTitle: string;
  timestamp: number;
  emotion: EmotionTag;
  onClose: () => void;
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function PinSuccessToast({
  songTitle,
  timestamp,
  emotion,
  onClose,
}: PinSuccessToastProps) {
  return (
    <div className="fixed bottom-[110px] left-1/2 -translate-x-1/2 z-[100] animate-slide-up">
      <div className="flex items-center gap-3 bg-[#282828] border border-sp-green/40 rounded-full pl-4 pr-2 py-2.5 shadow-2xl shadow-black/50 min-w-[280px]">
        <div className="w-9 h-9 rounded-full bg-sp-green/20 flex items-center justify-center shrink-0">
          <MapPin className="w-4 h-4 text-sp-green" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sp-text text-sm font-semibold">Moment pinned!</p>
          <p className="text-sp-muted text-xs truncate">
            {EMOTION_EMOJI[emotion]} {emotion} at{" "}
            <span className="text-sp-green font-mono">{formatTime(timestamp)}</span>
            {" · "}
            {songTitle}
          </p>
        </div>
        <button
          onClick={onClose}
          className="w-7 h-7 rounded-full hover:bg-[#3e3e3e] flex items-center justify-center text-sp-muted shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
