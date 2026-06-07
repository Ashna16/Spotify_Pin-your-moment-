import { NextRequest, NextResponse } from "next/server";
import { xtraceSearch } from "@/lib/xtrace";

export const runtime = "edge";
export async function GET(req: NextRequest) {
  const user_id = req.nextUrl.searchParams.get("user_id");
  const query = req.nextUrl.searchParams.get("q") ?? "emotional music moments";
  const limit = parseInt(req.nextUrl.searchParams.get("limit") ?? "10");

  if (!user_id)
    return NextResponse.json({ error: "user_id required" }, { status: 400 });

  const memories = await xtraceSearch(user_id, query, limit);
  return NextResponse.json({ memories });
}
