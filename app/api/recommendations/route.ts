import { NextRequest, NextResponse } from "next/server";
import { getRecommendationsByUser } from "@/lib/db";

export const runtime = "edge";
export async function GET(req: NextRequest) {
  const user_id = req.nextUrl.searchParams.get("user_id");
  if (!user_id)
    return NextResponse.json({ error: "user_id required" }, { status: 400 });

  const recommendations = await getRecommendationsByUser(user_id);
  return NextResponse.json({ recommendations });
}
