"use client";

import { Home, Search, Library, Music2, Radio } from "lucide-react";
import { Song } from "@/types";
import { EMOTION_META, SongPin } from "@/lib/emotions";
import clsx from "clsx";

type Tab = "player" | "moments" | "generate" | "discover";

interface SidebarProps {
  tab: Tab;
  onTabChange: (t: Tab) => void;
  songs: Song[];
  pinnedSongs: Song[];
  pinnedBySong: Record<string, SongPin[]>;
  activeSongId: string | null;
  onSongSelect: (song: Song) => void;
}

function latestPin(pins: SongPin[] | undefined): SongPin | undefined {
  if (!pins?.length) return undefined;
  return pins.reduce((a, b) => (a.timestamp >= b.timestamp ? a : b));
}

function uniquePinEmotions(pins: SongPin[]): SongPin["emotion"][] {
  const seen = new Set<SongPin["emotion"]>();
  const out: SongPin["emotion"][] = [];
  for (const pin of [...pins].sort((a, b) => b.timestamp - a.timestamp)) {
    if (!seen.has(pin.emotion)) {
      seen.add(pin.emotion);
      out.push(pin.emotion);
    }
  }
  return out;
}


const NAV_ITEMS: { id: Tab; icon: React.ReactNode; label: string }[] = [
  { id: "player",   icon: <Home    className="w-6 h-6" />, label: "Player" },
  { id: "moments",  icon: <Search  className="w-6 h-6" />, label: "My Moments" },
  { id: "discover", icon: <Radio   className="w-6 h-6" />, label: "Discover" },
  { id: "generate", icon: <Library className="w-6 h-6" />, label: "Generate" },
];

const MOOD_DOT: Record<string, string> = {
  calm:      "bg-blue-400",
  energized: "bg-orange-400",
  melancholy:"bg-slate-400",
  nostalgic: "bg-purple-400",
  hopeful:   "bg-yellow-400",
  peaceful:  "bg-emerald-400",
  anxious:   "bg-red-400",
};

function SongRow({
  song,
  active,
  pins,
  onSelect,
}: {
  song: Song;
  active: boolean;
  pins?: SongPin[];
  onSelect: () => void;
}) {
  const pinEmotions = pins?.length ? uniquePinEmotions(pins) : [];
  const latest = latestPin(pins);

  return (
    <button
      onClick={onSelect}
      className={clsx(
        "w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors group",
        active ? "bg-sp-hover" : "hover:bg-sp-hover/60"
      )}
    >
      <div className="relative w-8 h-8 shrink-0">
        <div
          className={clsx(
            "w-8 h-8 rounded flex items-center justify-center",
            active ? "bg-sp-hover" : "bg-[#282828] group-hover:bg-[#333]"
          )}
        >
          {active ? (
            <span className="flex gap-0.5 items-end h-4">
              {[3, 5, 4].map((h, i) => (
                <span
                  key={i}
                  className="w-0.5 bg-sp-green rounded-sm animate-pulse"
                  style={{ height: `${h * 2}px`, animationDelay: `${i * 150}ms` }}
                />
              ))}
            </span>
          ) : (
            <Music2 className="w-3.5 h-3.5 text-sp-muted" />
          )}
        </div>
      </div>

      <div className="min-w-0 text-left flex-1">
        <p
          className={clsx(
            "text-xs font-medium truncate leading-tight",
            active ? "text-sp-green" : "text-sp-text"
          )}
        >
          {song.title}
        </p>
        <p className="text-sp-muted text-[11px] truncate mt-0.5">{song.artist}</p>
      </div>

      <div className="flex items-center gap-1 shrink-0 ml-auto">
        {pinEmotions.slice(0, 2).map((emotion) => (
          <span
            key={emotion}
            className="text-[11px] leading-none"
            title={EMOTION_META[emotion].label}
          >
            {EMOTION_META[emotion].emoji}
          </span>
        ))}
        <span
          className={clsx(
            "w-1.5 h-1.5 rounded-full",
            MOOD_DOT[song.mood_cluster] ?? "bg-white/20"
          )}
          title={latest ? `Pinned · ${EMOTION_META[latest.emotion].label}` : song.mood_cluster}
        />
      </div>
    </button>
  );
}

export default function Sidebar({
  tab,
  onTabChange,
  songs,
  pinnedSongs,
  pinnedBySong,
  activeSongId,
  onSongSelect,
}: SidebarProps) {
  const pinnedIds = new Set(pinnedSongs.map((s) => s.id));

  return (
    <aside className="w-60 bg-sp-black flex flex-col shrink-0 select-none">
      {/* Logo */}
      <div className="px-4 pt-6 pb-4">
        <svg width="140" height="60" viewBox="0 0 280 120" xmlns="http://www.w3.org/2000/svg">
          <g transform="translate(10, 0)">
            <path d="M40 0 C22 0 8 14 8 32 C8 50 40 85 40 85 C40 85 72 50 72 32 C72 14 58 0 40 0 Z" fill="#1DB954"/>
            <circle cx="40" cy="30" r="19" fill="#ffffff"/>
            <rect x="44" y="16" width="5" height="22" rx="2.5" fill="#1DB954"/>
            <ellipse cx="38" cy="39" rx="7" ry="5" fill="#1DB954" transform="rotate(-15 38 39)"/>
            <path d="M49 16 C57 20 57 28 49 31" fill="none" stroke="#1DB954" strokeWidth="4" strokeLinecap="round"/>
            <ellipse cx="40" cy="89" rx="12" ry="4" fill="#1DB954" opacity="0.2"/>
          </g>
          <text x="88" y="42" fontFamily="Inter, system-ui, sans-serif" fontWeight="700" fontSize="26" fill="#1DB954" letterSpacing="-0.5">DropPoint</text>
          <text x="90" y="58" fontFamily="Inter, system-ui, sans-serif" fontWeight="400" fontSize="8" fill="#A7A7A7" letterSpacing="2">PIN YOUR MOMENT</text>
        </svg>
      </div>

      {/* Main nav */}
      <nav className="px-3 mb-4">
        {NAV_ITEMS.map(({ id, icon, label }) => (
          <button
            key={id}
            onClick={() => onTabChange(id)}
            className={clsx(
              "w-full flex items-center gap-4 px-3 py-2.5 rounded-md text-sm font-semibold transition-colors",
              tab === id
                ? "text-sp-text"
                : "text-sp-muted hover:text-sp-text"
            )}
          >
            <span className={tab === id ? "text-sp-text" : "text-sp-muted"}>
              {icon}
            </span>
            {label}
          </button>
        ))}
      </nav>

      {/* Divider */}
      <div className="mx-6 border-t border-[#282828] mb-4" />

      {/* Library header */}
      <div className="px-6 mb-2 flex items-center gap-2">
        <Library className="w-4 h-4 text-sp-muted" />
        <span className="text-sp-muted text-xs font-semibold uppercase tracking-widest">
          Library
        </span>
      </div>

      {/* Song list */}
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {pinnedSongs.length > 0 && (
          <>
            <p className="px-3 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-sp-green/80">
              Pinned
            </p>
            {pinnedSongs.map((song) => (
              <SongRow
                key={song.id}
                song={song}
                active={song.id === activeSongId}
                pins={pinnedBySong[song.id]}
                onSelect={() => onSongSelect(song)}
              />
            ))}
            <div className="mx-3 my-2 border-t border-[#282828]" />
          </>
        )}
        {songs
          .filter((song) => !pinnedIds.has(song.id))
          .map((song) => (
            <SongRow
              key={song.id}
              song={song}
              active={song.id === activeSongId}
              onSelect={() => onSongSelect(song)}
            />
          ))}
      </div>
    </aside>
  );
}
