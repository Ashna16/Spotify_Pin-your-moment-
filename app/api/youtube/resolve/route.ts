import { NextRequest, NextResponse } from "next/server";
import {
  buildYouTubeEmbedFromId,
  buildYouTubeWatchUrl,
  resolveYouTubeVideoId,
} from "@/lib/youtube";

export const runtime = "edge";
export async function GET(req: NextRequest) {
  const artist = req.nextUrl.searchParams.get("artist");
  const title = req.nextUrl.searchParams.get("title");
  const startParam = req.nextUrl.searchParams.get("start");
  const startSeconds = startParam ? parseInt(startParam, 10) : undefined;

  if (!artist || !title) {
    return NextResponse.json({ error: "artist and title required" }, { status: 400 });
  }

  const videoId = await resolveYouTubeVideoId(artist, title);

  if (videoId) {
    return NextResponse.json({
      video_id: videoId,
      embed_url: buildYouTubeEmbedFromId(
        videoId,
        Number.isFinite(startSeconds) ? startSeconds : undefined
      ),
      watch_url: `https://www.youtube.com/watch?v=${videoId}`,
    });
  }

  return NextResponse.json({
    video_id: null,
    embed_url: null,
    watch_url: buildYouTubeWatchUrl(artist, title),
  });
}
