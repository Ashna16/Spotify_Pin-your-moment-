import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db";

export const runtime = "edge";
export async function GET() {
  const songs = await ensureSeeded();
  return NextResponse.json({ songs, count: songs.length });
}
