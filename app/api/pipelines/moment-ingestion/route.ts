import { NextRequest, NextResponse } from "next/server";
import { rr } from "@/lib/rocketride";

export const runtime = "edge";
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const {
      song_id,
      title,
      artist,
      song_title,
      timestamp_seconds,
      emotion_tag,
      note,
      energy,
      valence,
      tempo,
      mood_cluster,
      user_id,
      moment_id,
    } = body;

    const resolvedTitle = title ?? song_title;

    if (!song_id || !user_id || !emotion_tag) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const result = await rr.pipeline("moment_ingestion_pipeline").run({
      song_id,
      title: resolvedTitle,
      artist,
      timestamp_seconds,
      emotion_tag,
      note: note || "",
      energy,
      valence,
      tempo,
      mood_cluster,
      user_id,
      moment_id,
    });

    return NextResponse.json({
      success: true,
      moment_profile: result.output,
      moment: {
        id: result.metadata?.moment_id,
        moment_profile: result.output,
        xtrace_memory_id: result.metadata?.xtrace_memory_id ?? null,
      },
      xtrace_memory_id: result.metadata?.xtrace_memory_id ?? null,
      pipeline: "moment_ingestion_pipeline",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("RocketRide moment ingestion error:", error);
    return NextResponse.json(
      { success: false, error: message, fallback: true },
      { status: 500 }
    );
  }
}
