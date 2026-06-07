import { NextRequest, NextResponse } from "next/server";
import { rr } from "@/lib/rocketride";

export const runtime = "edge";
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { user_id } = body;

    if (!user_id) {
      return NextResponse.json({ error: "user_id is required" }, { status: 400 });
    }

    const result = await rr.pipeline("recommendation_pipeline").run({ user_id });
    const output = result.output as {
      playlist_name: string;
      narrative: string;
      recommendations: unknown[];
      memory_citations: string[];
    };

    const recommendation = {
      id: result.metadata?.recommendation_id,
      user_id,
      playlist_name: output.playlist_name,
      narrative: output.narrative,
      recommendations: output.recommendations,
      memory_citations: output.memory_citations,
      created_at: new Date().toISOString(),
    };

    return NextResponse.json({
      success: true,
      playlist_name: output.playlist_name,
      narrative: output.narrative,
      recommendations: output.recommendations,
      memory_citations: output.memory_citations,
      recommendation,
      xtrace_artifact_id: result.metadata?.xtrace_artifact_id ?? null,
      pipeline: "recommendation_pipeline",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("RocketRide recommendation error:", error);
    return NextResponse.json(
      { success: false, error: message, fallback: true },
      { status: 500 }
    );
  }
}
