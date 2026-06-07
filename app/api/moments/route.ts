import { NextRequest, NextResponse } from "next/server";
import { getMomentsByUser, saveMoment, getSongById } from "@/lib/db";
import { PinnedMoment } from "@/types";
import { v4 as uuidv4 } from "uuid";

export const runtime = "edge";
export async function GET(req: NextRequest) {
  const user_id = req.nextUrl.searchParams.get("user_id");
  if (!user_id)
    return NextResponse.json({ error: "user_id required" }, { status: 400 });

  const moments = await Promise.all(
    (await getMomentsByUser(user_id)).map(async (m) => ({
      ...m,
      song: await getSongById(m.song_id),
    }))
  );
  return NextResponse.json({ moments });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const moment: PinnedMoment = {
    id: uuidv4(),
    user_id: body.user_id,
    song_id: body.song_id,
    timestamp_seconds: body.timestamp_seconds,
    emotion_tag: body.emotion_tag,
    note: body.note ?? "",
    moment_profile: null,
    xtrace_memory_id: null,
    created_at: new Date().toISOString(),
  };
  await saveMoment(moment);
  return NextResponse.json({ moment });
}
