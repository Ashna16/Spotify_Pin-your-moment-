"use client";

import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import { EmotionTag } from "@/types";

const EMOTION_COLORS: Record<EmotionTag, string> = {
  hopeful:   "#eab308",
  anxious:   "#ef4444",
  nostalgic: "#a78bfa",
  energized: "#f97316",
  melancholy:"#94a3b8",
  peaceful:  "#1DB954",
  loved:     "#ec4899",
};

const EMOTION_EMOJI: Record<EmotionTag, string> = {
  hopeful:   "🌅",
  anxious:   "⚡",
  nostalgic: "🌙",
  energized: "🔥",
  melancholy:"🌧️",
  peaceful:  "🌿",
  loved:     "❤️",
};

interface EmotionChartProps {
  moments: { emotion_tag: EmotionTag }[];
}

export default function EmotionChart({ moments }: EmotionChartProps) {
  const counts: Partial<Record<EmotionTag, number>> = {};
  moments.forEach((m) => { counts[m.emotion_tag] = (counts[m.emotion_tag] ?? 0) + 1; });

  const data = (Object.keys(EMOTION_COLORS) as EmotionTag[])
    .map((tag) => ({ tag, label: `${EMOTION_EMOJI[tag]} ${tag}`, count: counts[tag] ?? 0 }))
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count);

  if (data.length === 0) {
    return (
      <div className="h-28 flex items-center justify-center text-sp-muted text-sm">
        No moments pinned yet
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={140}>
      <BarChart data={data} margin={{ top: 4, right: 0, bottom: 4, left: -24 }}>
        <XAxis
          dataKey="label"
          tick={{ fill: "#A7A7A7", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: "#A7A7A7", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ fill: "rgba(255,255,255,0.04)" }}
          contentStyle={{
            background: "#282828",
            border: "1px solid #3e3e3e",
            borderRadius: "8px",
            color: "#fff",
            fontSize: "12px",
          }}
          formatter={(value: number) => [value, "pins"]}
        />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {data.map((entry) => (
            <Cell key={entry.tag} fill={EMOTION_COLORS[entry.tag]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
