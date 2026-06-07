import { NextRequest, NextResponse } from "next/server";
import { getPlaylistsByUser, savePlaylist, getSongById } from "@/lib/db";

export const runtime = "edge";
export async function GET(req: NextRequest) {
  const user_id = req.nextUrl.searchParams.get("user_id");
  if (!user_id)
    return NextResponse.json({ error: "user_id required" }, { status: 400 });

  const playlists = await Promise.all(
    (await getPlaylistsByUser(user_id)).map(async (p) => ({
      ...p,
      songs: (
        await Promise.all(p.song_ids.map((id) => getSongById(id)))
      ).filter(Boolean),
    }))
  );
  return NextResponse.json({ playlists });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const playlist = await savePlaylist(body);
  return NextResponse.json({ playlist });
}
