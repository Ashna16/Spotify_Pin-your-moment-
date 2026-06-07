"use client";

import { useState, useEffect, useRef } from "react";
import { Wifi } from "lucide-react";
import { XTraceMemory } from "@/types";
import clsx from "clsx";

interface LivingMemoryPanelProps {
  userId: string;
}

const EMOTION_COLOR: Record<string, string> = {
  hopeful:   "text-yellow-400",
  anxious:   "text-red-400",
  nostalgic: "text-purple-400",
  energized: "text-orange-400",
  melancholy:"text-slate-400",
  peaceful:  "text-emerald-400",
  loved:     "text-pink-400",
};

export default function LivingMemoryPanel({ userId }: LivingMemoryPanelProps) {
  const [memories, setMemories]   = useState<XTraceMemory[]>([]);
  const [newIds, setNewIds]       = useState<Set<string>>(new Set());
  const [connected, setConnected] = useState(false);
  const prevIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let mounted = true;

    async function poll() {
      try {
        const res = await fetch(`/api/xtrace/memories?user_id=${userId}&limit=5`);
        if (!res.ok) return;
        const { memories: fetched } = await res.json() as { memories: XTraceMemory[] };
        if (!mounted) return;

        const incoming = new Set<string>();
        fetched.forEach((m) => {
          if (!prevIdsRef.current.has(m.id)) incoming.add(m.id);
        });

        if (incoming.size > 0) {
          setNewIds(incoming);
          setTimeout(() => setNewIds(new Set()), 3000);
        }

        prevIdsRef.current = new Set(fetched.map((m) => m.id));
        setMemories(fetched);
        setConnected(true);
      } catch {
        setConnected(false);
      }
    }

    poll();
    const interval = setInterval(poll, 5000);
    return () => { mounted = false; clearInterval(interval); };
  }, [userId]);

  return (
    <div className="flex flex-col gap-2">
      {/* Connection status */}
      <div className="flex items-center gap-2 mb-1">
        <Wifi className={clsx("w-3 h-3", connected ? "text-sp-green" : "text-sp-muted/40")} />
        <span className={clsx("text-xs", connected ? "text-sp-green" : "text-sp-muted/40")}>
          {connected ? "Live" : "connecting…"}
        </span>
      </div>

      {memories.length === 0 ? (
        <div className="flex flex-col items-center py-8 gap-3">
          <div className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-sp-green/30 animate-pulse"
                style={{ animationDelay: `${i * 300}ms` }}
              />
            ))}
          </div>
          <p className="text-sp-muted text-xs text-center">Pin a moment to start writing memory…</p>
        </div>
      ) : (
        memories.map((memory) => {
          const isNew = newIds.has(memory.id);
          const emojiColor = EMOTION_COLOR[memory.metadata.emotion_tag] ?? "text-sp-muted";

          return (
            <div
              key={memory.id}
              className={clsx(
                "p-3 rounded-lg border text-xs transition-all duration-500",
                isNew
                  ? "bg-sp-green/5 border-sp-green/30 animate-fade-in"
                  : "bg-black/20 border-[#282828]"
              )}
            >
              {isNew && (
                <div className="flex items-center gap-1.5 mb-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-sp-green animate-pulse" />
                  <span className="text-sp-green text-[10px] font-semibold uppercase tracking-wider">
                    New memory
                  </span>
                </div>
              )}
              <p className="text-sp-muted leading-relaxed">{memory.content}</p>
              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-[#282828]">
                <span className={clsx("font-medium capitalize", emojiColor)}>
                  {memory.metadata.emotion_tag}
                </span>
                <span className="text-sp-muted/40">·</span>
                <span className="text-sp-muted/60 truncate">{memory.metadata.artist}</span>
                <span className="text-sp-muted/40 ml-auto shrink-0">
                  {new Date(memory.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              {memory.episode && (
                <p className="text-[10px] text-sp-muted/30 mt-1.5 truncate font-mono">
                  {memory.episode.id}
                </p>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
