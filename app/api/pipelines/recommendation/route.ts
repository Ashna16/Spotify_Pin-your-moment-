/**
 * Legacy path — forwards to recommendation_pipeline runner.
 * Prefer /api/pipelines/recommendations for new clients.
 */

import { NextRequest, NextResponse } from "next/server";
import { rr } from "@/lib/rocketride";

export const runtime = "edge";
export async function POST(req: NextRequest) {
  try {
    const { user_id } = await req.json();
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

    return NextResponse.json({ recommendation });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
