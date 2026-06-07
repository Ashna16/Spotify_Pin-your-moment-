import { NextResponse } from "next/server";
import { getSongs } from "@/lib/db";

export const runtime = "edge";
export async function GET() {
  const songs = await getSongs();
  return NextResponse.json({ songs });
}
