import { EmotionTag } from "@/types";

export const EMOTION_META: Record<
  EmotionTag,
  { emoji: string; label: string; bg: string; ring: string }
> = {
  hopeful:   { emoji: "🌅", label: "hopeful",   bg: "bg-yellow-500/25",  ring: "ring-yellow-500/50" },
  anxious:   { emoji: "⚡", label: "anxious",   bg: "bg-red-500/25",     ring: "ring-red-500/50" },
  nostalgic: { emoji: "🌙", label: "nostalgic", bg: "bg-purple-500/25",  ring: "ring-purple-500/50" },
  energized: { emoji: "🔥", label: "energized", bg: "bg-orange-500/25",  ring: "ring-orange-500/50" },
  melancholy:{ emoji: "🌧️", label: "melancholy",bg: "bg-slate-500/25",   ring: "ring-slate-500/50" },
  peaceful:  { emoji: "🌿", label: "peaceful",  bg: "bg-emerald-500/25", ring: "ring-emerald-500/50" },
  loved:     { emoji: "❤️", label: "loved",     bg: "bg-pink-500/25",    ring: "ring-pink-500/50" },
};

export interface SongPin {
  timestamp: number;
  emotion: EmotionTag;
}
