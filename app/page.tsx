"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { ChevronLeft, ChevronRight, User, Loader2 } from "lucide-react";
import { Song, User as UserType, EmotionTag } from "@/types";
import { SongPin } from "@/lib/emotions";
import Sidebar from "@/components/Sidebar";
import BottomPlayerBar from "@/components/BottomPlayerBar";
import PlayerScreen from "@/components/PlayerScreen";
import MomentsScreen from "@/components/MomentsScreen";
import GenerateScreen from "@/components/GenerateScreen";
import DiscoverScreen from "@/components/DiscoverScreen";
import PinModal from "@/components/PinModal";
import PinSuccessToast from "@/components/PinSuccessToast";
import { PipelineIndicator } from "@/components/PipelineIndicator";
import { usePipelineStatus } from "@/hooks/usePipelineStatus";
import clsx from "clsx";

type Tab = "player" | "moments" | "generate" | "discover";

export default function Home() {
  const [tab, setTab] = useState<Tab>("player");
  const [tabHistory, setTabHistory] = useState<Tab[]>(["player"]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const [user, setUser]       = useState<UserType | null>(null);
  const [songs, setSongs]     = useState<Song[]>([]);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [nameInput, setNameInput] = useState("");

  // Player state — hoisted so sidebar + bottom bar share it
  const [activeSong, setActiveSong]     = useState<Song | null>(null);
  const [timestamp, setTimestamp]       = useState(0);
  const [isPlaying, setIsPlaying]       = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pipelineStatus, setPipelineStatus] = useState<string | null>(null);
  const [momentRefreshTick, setMomentRefreshTick] = useState(0);
  const [pinHint, setPinHint] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<{
    emotion: EmotionTag;
    timestamp: number;
    songTitle: string;
  } | null>(null);
  const [pinnedBySong, setPinnedBySong] = useState<Record<string, SongPin[]>>({});

  const {
    status: pipelineHookStatus,
    activePipeline,
    startPipeline,
    completePipeline,
    failPipeline,
  } = usePipelineStatus();

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // ── Timer ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (isPlaying) {
      intervalRef.current = setInterval(() => setTimestamp((t) => t + 1), 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [isPlaying]);

  // ── Bootstrap ────────────────────────────────────────────────────────────
  useEffect(() => {
    async function bootstrap() {
      try {
        const res = await fetch("/api/seed");
        const { songs: s } = await res.json();
        const list = s ?? [];
        setSongs(list);
        if (list.length > 0) setActiveSong(list[0]);
      } catch { /* ignore */ }

      const storedId   = localStorage.getItem("droppoint_user_id");
      const storedName = localStorage.getItem("droppoint_user_name");
      if (storedId && storedName) {
        try {
          await fetch("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: storedId, display_name: storedName }),
          });
          setUser({ id: storedId, display_name: storedName, created_at: "" });
        } catch { setShowNamePrompt(true); }
      } else {
        setShowNamePrompt(true);
      }
      setBootstrapping(false);
    }
    bootstrap();
  }, []);

  // ── Tab navigation with history ──────────────────────────────────────────
  function navigateTo(newTab: Tab) {
    if (newTab === tab) return;
    const trimmed = tabHistory.slice(0, historyIdx + 1);
    setTabHistory([...trimmed, newTab]);
    setHistoryIdx(trimmed.length);
    setTab(newTab);
  }

  function goBack() {
    if (historyIdx === 0) return;
    const prev = tabHistory[historyIdx - 1];
    setHistoryIdx((i) => i - 1);
    setTab(prev);
  }

  function goForward() {
    if (historyIdx >= tabHistory.length - 1) return;
    const next = tabHistory[historyIdx + 1];
    setHistoryIdx((i) => i + 1);
    setTab(next);
  }

  // ── Song selection (from sidebar) ────────────────────────────────────────
  function handleSongSelect(song: Song) {
    setActiveSong(song);
    setTimestamp(0);
    setIsPlaying(true);
    setPipelineStatus(null);
    navigateTo("player");
  }

  const loadPinnedMoments = useCallback(async (uid: string) => {
    try {
      const res = await fetch(`/api/moments?user_id=${uid}`);
      const { moments } = await res.json();
      const bySong: Record<string, SongPin[]> = {};
      for (const m of moments ?? []) {
        const pin: SongPin = {
          timestamp: m.timestamp_seconds,
          emotion: m.emotion_tag,
        };
        if (!bySong[m.song_id]) bySong[m.song_id] = [];
        bySong[m.song_id].push(pin);
      }
      setPinnedBySong(bySong);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (user?.id) loadPinnedMoments(user.id);
  }, [user, momentRefreshTick, loadPinnedMoments]);

  const pinnedSongs = useMemo(() => {
    const latestPinAt = (songId: string) =>
      Math.max(...(pinnedBySong[songId]?.map((p) => p.timestamp) ?? [0]));

    return songs
      .filter((s) => (pinnedBySong[s.id]?.length ?? 0) > 0)
      .sort((a, b) => latestPinAt(b.id) - latestPinAt(a.id));
  }, [songs, pinnedBySong]);

  function openPinModal() {
    if (!activeSong) {
      setPinHint("Select a song from the library first");
      setTimeout(() => setPinHint(null), 3000);
      return;
    }
    setShowPinModal(true);
  }

  // ── Pin flow ─────────────────────────────────────────────────────────────
  async function handlePinConfirm(emotion: EmotionTag, note: string) {
    if (!activeSong || !user) return;
    const pinnedAt = timestamp;
    const songTitle = activeSong.title;
    const songId = activeSong.id;
    setShowPinModal(false);
    startPipeline("moment_ingestion_pipeline");
    setPipelineStatus("🚀 Pipeline Running…");

    try {
      const res = await fetch("/api/pipelines/moment-ingestion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          song_id: songId,
          title: activeSong.title,
          artist: activeSong.artist,
          timestamp_seconds: pinnedAt,
          emotion_tag: emotion,
          note: note || "",
          energy: activeSong.energy,
          valence: activeSong.valence,
          tempo: activeSong.tempo,
          mood_cluster: activeSong.mood_cluster,
          user_id: user.id,
        }),
      });

      if (!res.ok) throw new Error("Pipeline failed");

      completePipeline();
      setPipelineStatus("✓ Pinned");
      setPinSuccess({ emotion, timestamp: pinnedAt, songTitle });
      setPinnedBySong((prev) => ({
        ...prev,
        [songId]: [...(prev[songId] ?? []), { timestamp: pinnedAt, emotion }],
      }));
      setMomentRefreshTick((t) => t + 1);
      setTimeout(() => setPipelineStatus(null), 3000);
      setTimeout(() => setPinSuccess(null), 5000);
    } catch {
      failPipeline();
      setPipelineStatus("✗ Error");
      setTimeout(() => setPipelineStatus(null), 3000);
    }
  }

  async function handleCreateUser() {
    if (!nameInput.trim()) return;
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ display_name: nameInput.trim() }),
    });
    const newUser: UserType = await res.json();
    localStorage.setItem("droppoint_user_id", newUser.id);
    localStorage.setItem("droppoint_user_name", newUser.display_name);
    setUser(newUser);
    setShowNamePrompt(false);
  }

  const userId = user?.id ?? "";

  // ── Loading screen ───────────────────────────────────────────────────────
  if (bootstrapping) {
    return (
      <div className="h-full flex items-center justify-center bg-sp-black">
        <div className="flex flex-col items-center gap-4">
          <span className="text-4xl">📍</span>
          <Loader2 className="w-5 h-5 text-sp-green animate-spin" />
        </div>
      </div>
    );
  }

  // ── Name prompt ──────────────────────────────────────────────────────────
  if (showNamePrompt) {
    return (
      <div className="h-full flex items-center justify-center bg-sp-black p-4">
        <div className="w-full max-w-[400px] bg-[#121212] rounded-2xl p-8 animate-fade-in border border-[#282828]">
          <div className="text-center mb-8">
            <span className="text-5xl block mb-4">📍</span>
            <h1 className="text-sp-text text-3xl font-extrabold tracking-tight mb-2">DropPoint</h1>
            <p className="text-sp-muted text-sm">Pin emotional moments in music.</p>
          </div>
          <div className="flex flex-col gap-3">
            <input
              type="text"
              placeholder="What's your name?"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateUser()}
              autoFocus
              className="w-full bg-[#282828] border border-[#3e3e3e] rounded-md px-4 py-3 text-sp-text placeholder-[#6a6a6a] focus:outline-none focus:border-sp-green text-sm transition-colors"
            />
            <button
              onClick={handleCreateUser}
              disabled={!nameInput.trim()}
              className="w-full py-3 bg-sp-green hover:bg-sp-green-hover text-black font-bold rounded-full transition-all disabled:opacity-40 disabled:cursor-not-allowed text-sm"
            >
              Get Started
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Main app ─────────────────────────────────────────────────────────────
  return (
    <div className="h-full flex flex-col bg-sp-black">
      <PipelineIndicator status={pipelineHookStatus} activePipeline={activePipeline} />
      <div className="flex flex-1 overflow-hidden gap-2 p-2">
        {/* Left Sidebar */}
        <Sidebar
          tab={tab}
          onTabChange={navigateTo}
          songs={songs}
          pinnedSongs={pinnedSongs}
          pinnedBySong={pinnedBySong}
          activeSongId={activeSong?.id ?? null}
          onSongSelect={handleSongSelect}
        />

        {/* Main content panel */}
        <div className="flex-1 flex flex-col rounded-lg overflow-hidden bg-[#121212] min-w-0">
          {/* Top bar */}
          <div className="flex items-center justify-between px-6 py-4 shrink-0">
            <div className="flex items-center gap-2">
              <button
                onClick={goBack}
                disabled={historyIdx === 0}
                className="w-8 h-8 rounded-full bg-[#000000]/60 flex items-center justify-center text-sp-text disabled:opacity-30 hover:bg-[#282828] transition-colors disabled:cursor-default"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={goForward}
                disabled={historyIdx >= tabHistory.length - 1}
                className="w-8 h-8 rounded-full bg-[#000000]/60 flex items-center justify-center text-sp-text disabled:opacity-30 hover:bg-[#282828] transition-colors disabled:cursor-default"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button className="flex items-center gap-2 bg-[#000000] hover:bg-[#282828] rounded-full pl-0.5 pr-4 py-0.5 transition-colors">
                <div className="w-7 h-7 rounded-full bg-sp-card flex items-center justify-center">
                  <User className="w-3.5 h-3.5 text-sp-muted" />
                </div>
                <span className="text-sp-text text-sm font-semibold">{user?.display_name}</span>
              </button>
            </div>
          </div>

          {/* Scrollable screen content */}
          <div className="flex-1 overflow-y-auto">
            {tab === "player" && (
              <PlayerScreen
                activeSong={activeSong}
                isPlaying={isPlaying}
                timestamp={timestamp}
                songPins={activeSong ? pinnedBySong[activeSong.id] ?? [] : []}
                onPlayToggle={() => setIsPlaying((p) => !p)}
                onPinClick={openPinModal}
              />
            )}
            {tab === "moments" && userId && (
              <MomentsScreen userId={userId} refreshTick={momentRefreshTick} />
            )}
            {tab === "discover" && userId && (
              <DiscoverScreen
                userId={userId}
                refreshTick={momentRefreshTick}
                startPipeline={startPipeline}
                completePipeline={completePipeline}
                failPipeline={failPipeline}
              />
            )}
            {tab === "generate" && userId && (
              <GenerateScreen
                key={momentRefreshTick}
                userId={userId}
                startPipeline={startPipeline}
                completePipeline={completePipeline}
                failPipeline={failPipeline}
              />
            )}
          </div>
        </div>
      </div>

      {/* Bottom player bar */}
      <BottomPlayerBar
        activeSong={activeSong}
        timestamp={timestamp}
        isPlaying={isPlaying}
        pipelineStatus={pipelineStatus}
        songPins={activeSong ? pinnedBySong[activeSong.id] ?? [] : []}
        pinHint={pinHint}
        onPlayToggle={() => setIsPlaying((p) => !p)}
        onPinClick={openPinModal}
      />

      {/* Pin modal */}
      {showPinModal && activeSong && (
        <PinModal
          song={activeSong}
          timestamp={timestamp}
          onConfirm={handlePinConfirm}
          onClose={() => setShowPinModal(false)}
        />
      )}

      {/* Pin success toast */}
      {pinSuccess && (
        <PinSuccessToast
          songTitle={pinSuccess.songTitle}
          timestamp={pinSuccess.timestamp}
          emotion={pinSuccess.emotion}
          onClose={() => setPinSuccess(null)}
        />
      )}
    </div>
  );
}
