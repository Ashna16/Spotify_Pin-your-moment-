/**
 * XTrace Memory API client (v1).
 * Uses local in-memory cache when the API is unavailable or org id is missing.
 */

import { XTraceMemory, XTraceEpisode } from "@/types";
import {
  saveXTraceMemory,
  getXTraceMemoriesByUser,
  searchXTraceMemories,
} from "./db";
import { v4 as uuidv4 } from "uuid";

const XTRACE_API_KEY = process.env.XTRACE_API_KEY;
const XTRACE_ORG_ID = process.env.XTRACE_ORG_ID;

const XTRACE_HOSTS = [
  process.env.XTRACE_BASE_URL?.replace(/\/$/, ""),
  "https://api.production.xtrace.ai",
  "https://api.xtrace.ai",
]
  .filter(Boolean)
  .map((url) => url!.replace(/\/v1$/, ""))
  .filter((url, i, arr) => arr.indexOf(url) === i);

export interface XTraceWritePayload {
  content: string;
  episode: XTraceEpisode;
  metadata: XTraceMemory["metadata"];
}

interface ApiMemory {
  id: string;
  text: string;
  user_id?: string | null;
  conv_id?: string | null;
  created_at?: string | null;
  type?: string;
  details?: { title?: string | null };
}

function xtraceHeaders(): Record<string, string> | null {
  if (!XTRACE_API_KEY) return null;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${XTRACE_API_KEY}`,
    "Content-Type": "application/json",
  };
  if (XTRACE_ORG_ID) headers["X-Org-Id"] = XTRACE_ORG_ID;
  return headers;
}

async function xtraceFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response | null> {
  const headers = xtraceHeaders();
  if (!headers) return null;

  for (const host of XTRACE_HOSTS) {
    try {
      const res = await fetch(`${host}/v1${path}`, {
        ...init,
        headers: { ...headers, ...(init.headers as Record<string, string>) },
        cache: "no-store",
      });
      if (res.status === 404 && res.url.includes("api.xtrace.ai")) continue;
      return res;
    } catch {
      continue;
    }
  }
  return null;
}

function toXTraceMemory(
  row: ApiMemory,
  fallback?: Partial<XTraceMemory>
): XTraceMemory {
  return {
    id: row.id,
    content: row.text,
    episode: {
      id: row.conv_id ?? fallback?.episode?.id ?? "unknown",
      label: row.details?.title ?? fallback?.episode?.label ?? row.text.slice(0, 60),
    },
    metadata: fallback?.metadata ?? {
      song_id: "",
      artist: "",
      emotion_tag: "",
      timestamp_seconds: 0,
      mood_cluster: "",
      user_id: row.user_id ?? "",
    },
    created_at: row.created_at ?? new Date().toISOString(),
  };
}

function cacheMemory(payload: XTraceWritePayload, id: string): string {
  const memory: XTraceMemory = {
    id,
    content: payload.content,
    episode: payload.episode,
    metadata: payload.metadata,
    created_at: new Date().toISOString(),
  };
  saveXTraceMemory(memory);
  return id;
}

/** Build a 30-minute-bucketed episode for a given user + song context. */
export function buildEpisode(userId: string, songTitle: string): XTraceEpisode {
  const date = new Date().toISOString().split("T")[0];
  const bucket = Math.floor(Date.now() / (1000 * 60 * 30));
  return {
    id: `session_${userId}_${date}_${bucket}`,
    label: `Listening session — ${songTitle} area, ${date}`,
  };
}

export async function xtraceWrite(payload: XTraceWritePayload): Promise<string> {
  const body = {
    user_id: payload.metadata.user_id,
    conv_id: payload.episode.id,
    messages: [
      {
        role: "user",
        content: `[${payload.metadata.emotion_tag} @ ${payload.metadata.timestamp_seconds}s in ${payload.metadata.mood_cluster} mood] ${payload.content}`,
      },
    ],
    app_id: "droppoint",
  };

  const res = await xtraceFetch("/memories?wait=true", {
    method: "POST",
    body: JSON.stringify(body),
  });

  if (res?.ok) {
    const data = await res.json();
    const memoryId =
      data?.result?.memories_created?.[0]?.id ??
      data?.result?.memories_updated?.[0]?.id ??
      data?.id ??
      uuidv4();
    return cacheMemory(payload, memoryId);
  }

  return cacheMemory(payload, uuidv4());
}

export async function xtraceList(user_id: string, limit = 5): Promise<XTraceMemory[]> {
  const res = await xtraceFetch(
    `/memories?user_id=${encodeURIComponent(user_id)}&limit=${limit}&order=created_at_desc`
  );

  if (res?.ok) {
    const data = await res.json();
    const rows: ApiMemory[] = data.data ?? data.memories ?? [];
    return rows.map((row) => toXTraceMemory(row, { metadata: { ...emptyMetadata(), user_id } }));
  }

  return getXTraceMemoriesByUser(user_id, limit);
}

export interface XTraceArtifactPayload {
  type: string;
  label: string;
  content: string;
  provenance: {
    memory_ids: string[];
    episode: string;
  };
}

export async function xtraceWriteArtifact(
  payload: XTraceArtifactPayload,
  user_id = "droppoint"
): Promise<string> {
  const body = {
    user_id,
    conv_id: payload.provenance.episode,
    messages: [
      {
        role: "assistant",
        content: `Playlist artifact: ${payload.label}\n${payload.content}`,
      },
    ],
    extract_artifacts: true,
    app_id: "droppoint",
  };

  const res = await xtraceFetch("/memories?wait=true", {
    method: "POST",
    body: JSON.stringify(body),
  });

  if (res?.ok) {
    const data = await res.json();
    return (
      data?.result?.memories_created?.find((m: { type?: string }) => m.type === "artifact")
        ?.id ??
      data?.result?.memories_created?.[0]?.id ??
      uuidv4()
    );
  }

  return uuidv4();
}

export async function xtraceSearch(
  user_id: string,
  query: string,
  limit = 10
): Promise<XTraceMemory[]> {
  const res = await xtraceFetch("/memories/search", {
    method: "POST",
    body: JSON.stringify({
      user_id,
      query,
      mode: "retrieve",
      limit,
    }),
  });

  if (res?.ok) {
    const data = await res.json();
    const rows: ApiMemory[] = data.data ?? data.memories ?? [];
    return rows
      .filter((m) => !m.user_id || m.user_id === user_id)
      .map((row) => toXTraceMemory(row, { metadata: { ...emptyMetadata(), user_id } }));
  }

  return searchXTraceMemories(user_id, query, limit);
}

function emptyMetadata(): XTraceMemory["metadata"] {
  return {
    song_id: "",
    artist: "",
    emotion_tag: "",
    timestamp_seconds: 0,
    mood_cluster: "",
    user_id: "",
  };
}
