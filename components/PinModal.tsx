"use client";

import { useState } from "react";
import { X, MapPin } from "lucide-react";
import { EmotionTag, Song } from "@/types";
import clsx from "clsx";

const EMOTIONS: { tag: EmotionTag; emoji: string; bg: string; active: string }[] = [
  { tag: "hopeful",   emoji: "🌅", bg: "hover:bg-yellow-500/10 border-[#282828]",  active: "bg-yellow-500/20 border-yellow-500/50 text-yellow-300" },
  { tag: "anxious",   emoji: "⚡", bg: "hover:bg-red-500/10 border-[#282828]",     active: "bg-red-500/20 border-red-500/50 text-red-300" },
  { tag: "nostalgic", emoji: "🌙", bg: "hover:bg-purple-500/10 border-[#282828]",  active: "bg-purple-500/20 border-purple-500/50 text-purple-300" },
  { tag: "energized", emoji: "🔥", bg: "hover:bg-orange-500/10 border-[#282828]",  active: "bg-orange-500/20 border-orange-500/50 text-orange-300" },
  { tag: "melancholy",emoji: "🌧️", bg: "hover:bg-slate-500/10 border-[#282828]",   active: "bg-slate-500/20 border-slate-500/50 text-slate-300" },
  { tag: "peaceful",  emoji: "🌿", bg: "hover:bg-emerald-500/10 border-[#282828]", active: "bg-emerald-500/20 border-emerald-500/50 text-emerald-300" },
  { tag: "loved",     emoji: "❤️", bg: "hover:bg-pink-500/10 border-[#282828]",    active: "bg-pink-500/20 border-pink-500/50 text-pink-300" },
];

interface PinModalProps {
  song: Song;
  timestamp: number;
  onConfirm: (emotion: EmotionTag, note: string) => Promise<void>;
  onClose: () => void;
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function PinModal({ song, timestamp, onConfirm, onClose }: PinModalProps) {
  const [selected, setSelected] = useState<EmotionTag | null>(null);
  const [note, setNote]         = useState("");
  const [loading, setLoading]   = useState(false);

  async function handlePin() {
    if (!selected) return;
    setLoading(true);
    await onConfirm(selected, note);
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#282828] rounded-2xl shadow-2xl animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          <div>
            <h2 className="text-sp-text font-bold text-base flex items-center gap-2">
              <MapPin className="w-4 h-4 text-sp-green" />
              Pin This Moment
            </h2>
            <p className="text-sp-muted text-xs mt-0.5">
              {song.title} · {song.artist} ·{" "}
              <span className="text-sp-green font-mono">{formatTime(timestamp)}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[#3e3e3e] text-sp-muted hover:text-sp-text transition-colors flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pb-5">
          {/* Emotion pills */}
          <p className="text-sp-muted text-xs font-semibold uppercase tracking-wider mb-3">
            How does this feel?
          </p>
          <div className="grid grid-cols-3 gap-2 mb-4">
            {EMOTIONS.map(({ tag, emoji, bg, active }) => (
              <button
                key={tag}
                onClick={() => setSelected(tag)}
                className={clsx(
                  "flex flex-col items-center gap-1.5 py-3 rounded-xl border text-sm font-medium transition-all",
                  selected === tag
                    ? active
                    : clsx("text-sp-muted border-[#3e3e3e]", bg)
                )}
              >
                <span className="text-xl">{emoji}</span>
                <span className="capitalize text-xs">{tag}</span>
              </button>
            ))}
          </div>

          {/* Note */}
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note (optional)…"
            rows={3}
            className="w-full bg-[#1a1a1a] border border-[#3e3e3e] rounded-xl px-4 py-3 text-sp-text placeholder-[#5a5a5a] text-sm resize-none focus:outline-none focus:border-sp-green/50 transition-colors mb-4"
          />

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 py-3 rounded-full border border-[#3e3e3e] text-sp-muted hover:text-sp-text hover:border-[#535353] transition-colors text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handlePin}
              disabled={!selected || loading}
              className={clsx(
                "flex-1 py-3 rounded-full text-sm font-bold transition-all",
                selected && !loading
                  ? "bg-sp-green hover:bg-sp-green-hover text-black hover:scale-[1.02]"
                  : "bg-[#3e3e3e] text-sp-muted cursor-not-allowed"
              )}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  Pinning…
                </span>
              ) : (
                "📍 Pin It"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
