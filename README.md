# DropPoint — Pin Your Moment

**DropPoint** is a music app that lets you pin emotional moments inside songs, build a sonic fingerprint over time, and get AI-powered playlist recommendations based on how music makes you feel — not just what you listen to.

**Live demo:** https://spotify-pin-your-moment-in-songshackathon.butterbase.dev

---

## What you can do

| Tab | What it does |
|-----|----------------|
| **Player** | Play songs from the library, scrub the timeline, pin a moment at the current timestamp |
| **My Moments** | Browse everything you've pinned |
| **Discover** | Get similar tracks (>50% match) based on your pins, with AI-written “why you’ll like this” reasons |
| **Generate** | Build emotion-grouped playlists (hopeful, energized, nostalgic, etc.) with min. 5 tracks per section |

Pinned songs appear at the top of the library sidebar with mood emoji badges.

---

## Architecture

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────────────────┐
│  Next.js UI │────▶│  API Routes      │────▶│  Butterbase (DB + Claude)   │
│  (React)    │     │  /api/pipelines/*│     │  XTrace (semantic memory)   │
└─────────────┘     └──────────────────┘     │  Last.fm (similar tracks)  │
                                               │  YouTube (audio previews)  │
                                               └─────────────────────────────┘
```

---

## How each service is used

### Butterbase — database, AI gateway & hosting

[Butterbase](https://butterbase.ai) is the AI-native backend. DropPoint uses it for:

1. **PostgreSQL-style data storage** (`lib/db.ts`, `lib/butterbase.ts`)
   - `users` — display names
   - `songs` — 29-track seed library (YouTube IDs, audio features, mood clusters)
   - `pinned_moments` — pins + Claude-generated moment profiles
   - `playlists` — generated playlists with emotion sections
   - `recommendations` — Discover results

2. **Claude AI gateway** (`lib/claude.ts`)
   - Calls `POST /v1/{app_id}/chat/completions` with model `anthropic/claude-haiku-4.5`
   - No direct Anthropic API key in the app — only `BUTTERBASE_SERVICE_KEY`
   - Used for moment profiling, playlist narratives, and similarity explanations

3. **Frontend hosting**
   - Deployed via Butterbase Edge SSR (Cloudflare Workers + `@cloudflare/next-on-pages`)

**Env vars:** `NEXT_PUBLIC_BUTTERBASE_URL`, `NEXT_PUBLIC_BUTTERBASE_ANON_KEY`, `BUTTERBASE_SERVICE_KEY`

**Fallback:** If Butterbase is not configured, data is stored in in-memory Maps (lost on server restart) and Claude returns deterministic mock JSON.

---

### XTrace — semantic memory

[XTrace](https://xtrace.ai) stores and searches **semantic memories** built from your pins.

| When | What happens |
|------|----------------|
| **Pin** | Claude’s `memory_summary` is written to XTrace as a searchable memory |
| **Discover / Generate** | `xtraceSearch()` pulls relevant past memories to enrich Claude prompts |

**Files:** `lib/xtrace.ts`, `app/api/xtrace/search/route.ts`, `app/api/xtrace/memories/route.ts`

**Env vars:** `XTRACE_API_KEY`, `XTRACE_ORG_ID`, `XTRACE_BASE_URL`

**Fallback:** In-memory cache in `lib/db.ts` when the API is unavailable.

---

### Last.fm — similar track discovery

[Last.fm](https://www.last.fm/api) finds musically similar tracks and ranks them by popularity.

| Feature | Usage |
|---------|--------|
| **Discover** | `track.getSimilar` + artist top tracks + emotion-specific mainstream hit pools |
| **Generate** | Same, grouped by emotion tag from pinned moments |

Only tracks with **>50% similarity** are shown in Discover. Playcount is used to bias toward recognizable hits.

**Files:** `lib/lastfm.ts`, `lib/track-picker.ts`

**Env var:** `LASTFM_API_KEY` (free at [last.fm/api/account/create](https://www.last.fm/api/account/create))

**Fallback:** Curated mainstream hit lists per emotion when the API key is missing.

---

### YouTube — song previews

YouTube provides in-app audio/video previews for library songs and generated recommendations.

| Layer | Behavior |
|-------|----------|
| **Library player** | Embeds `youtube_video_id` from the song seed data |
| **Discover / Generate** | `/api/youtube/resolve` searches by artist + title via InnerTube (and optional YouTube Data API) |

**Files:** `lib/youtube.ts`, `components/YouTubePlayer.tsx`, `app/api/youtube/resolve/route.ts`

**Optional env var:** `YOUTUBE_API_KEY` (InnerTube fallback works without it)

---

### RocketRide — pipeline orchestration (conceptual)

[RocketRide](https://github.com) defines the **pipeline graph** in `rocketride/pipelines.json` — the visual flow of Pin and Discover steps (LLM → XTrace → DB → Last.fm).

In this project, pipelines are implemented as **Next.js API routes**, not a separate RocketRide server:

| Pipeline ID | Route | Implementation |
|-------------|-------|----------------|
| `moment_ingestion_pipeline` | `POST /api/pipelines/moment-ingestion` | `lib/pipelines/moment-ingestion.ts` |
| `recommendation_pipeline` | `POST /api/pipelines/recommendation` | `lib/pipelines/recommendation.ts` |
| Playlist generation | `POST /api/pipelines/playlist-generation` | `app/api/pipelines/playlist-generation/route.ts` |

`lib/rocketride.ts` is a local shim that routes pipeline calls to these implementations.

**Env var:** `ROCKETRIDE_API_KEY` (reserved for future SDK integration)

---

### Claude (via Butterbase) — what the LLM actually does

Claude does **not** pick tracks. It adds language and structure:

| Step | Claude output |
|------|----------------|
| **Pin** | `{ primary_emotion, intensity, mood_description, keywords, memory_summary, lastfm_seed_tags }` |
| **Discover** | Playlist name, narrative, per-track `similarity_reason`, memory citations |
| **Generate** | Playlist name, narrative, per-track reasons grouped by emotion |

Track selection, timestamp prediction, and video resolution are handled by Last.fm, heuristics, and YouTube respectively.

---

## Pin flow (end to end)

1. User plays a song and clicks **Pin** at a timestamp with an emotion (hopeful, energized, loved, etc.)
2. **Butterbase** saves the raw pin
3. **Claude** (via Butterbase) profiles the moment → JSON moment profile
4. **XTrace** stores the memory summary for future semantic search
5. **Butterbase** updates the pin with profile + XTrace memory ID

---

## Discover flow

1. Load user’s pinned moments from **Butterbase**
2. **Last.fm** fetches similar tracks per pinned song (filtered to >50% match, ranked by playcount)
3. **XTrace** searches memories for emotional context
4. **Claude** writes narratives and “why you’ll like this” per track
5. **YouTube** resolves embed URLs on preview
6. Results saved to **Butterbase** `recommendations` table

---

## Generate flow

1. Load pins + **XTrace** memories
2. Group pins by emotion tag
3. **Last.fm** fills each emotion section (minimum 5 tracks)
4. **Claude** writes playlist narrative and per-track reasons
5. Predicted peak timestamps assigned per track (heuristic, not LLM)
6. **YouTube** embed resolved with `start` param for preview
7. Playlist saved to **Butterbase**

---

## Getting started

### Prerequisites

- Node.js 18+
- Accounts/keys for: [Butterbase](https://butterbase.ai), [XTrace](https://app.xtrace.ai), [Last.fm API](https://www.last.fm/api/account/create)

### Setup

```bash
git clone https://github.com/Ashna16/Spotify_Pin-your-moment-.git
cd Spotify_Pin-your-moment-
npm install
cp .env.local.example .env.local
# Fill in your keys in .env.local — never commit this file
npm run dev
```

Open http://localhost:3000

### Environment variables

Copy `.env.local.example` → `.env.local`. **Do not commit `.env.local`.**

| Variable | Service | Required |
|----------|---------|----------|
| `NEXT_PUBLIC_BUTTERBASE_URL` | Butterbase API URL | Yes (for production) |
| `NEXT_PUBLIC_BUTTERBASE_ANON_KEY` | Butterbase app ID | Yes |
| `BUTTERBASE_SERVICE_KEY` | Butterbase server key (DB + Claude) | Yes |
| `XTRACE_API_KEY` | XTrace memory API | Recommended |
| `XTRACE_ORG_ID` | XTrace org scope | Recommended |
| `LASTFM_API_KEY` | Last.fm similar tracks | Recommended |
| `ROCKETRIDE_API_KEY` | RocketRide (future) | Optional |
| `YOUTUBE_API_KEY` | YouTube Data API | Optional |
| `NEXT_PUBLIC_APP_URL` | App base URL | Optional |

---

## Deploy to Butterbase

```bash
npm run build
npm run pages:build
npx @butterbase/cli deploy:edge-ssr --app YOUR_APP_ID --from .vercel/output/static
```

Set env vars on Butterbase:

```bash
npx @butterbase/cli env set-file --app YOUR_APP_ID .env.local
```

---

## Project structure

```
app/
  page.tsx              # Main shell (Player, Discover, Generate, Moments)
  api/
    pipelines/          # Pin, Discover, Generate pipelines
    moments/            # CRUD for pins
    seed/               # Song library bootstrap
    youtube/resolve/    # Video ID lookup
components/             # UI screens
lib/
  db.ts                 # Butterbase data layer
  claude.ts             # Claude via Butterbase gateway
  xtrace.ts             # Semantic memory client
  lastfm.ts             # Similar tracks + mainstream pools
  youtube.ts            # Embed URL resolution
  pipelines/            # Pipeline business logic
  songs.ts              # Seed song library
rocketride/
  pipelines.json        # Pipeline graph definition
```

---

## Tech stack

- **Next.js 14** (App Router, Edge runtime API routes)
- **React 18** + Tailwind CSS
- **Butterbase** — DB, Claude gateway, hosting
- **XTrace** — semantic memory
- **Last.fm** — music similarity
- **YouTube** — previews
- **Claude Haiku 4.5** — moment profiling & narratives (via Butterbase)

---

## License

MIT
