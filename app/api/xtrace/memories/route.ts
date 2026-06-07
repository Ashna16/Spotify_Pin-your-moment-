import { NextRequest, NextResponse } from "next/server";
import { xtraceList, xtraceWrite } from "@/lib/xtrace";

export const runtime = "edge";
export async function GET(req: NextRequest) {
  const user_id = req.nextUrl.searchParams.get("user_id");
  const limit = parseInt(req.nextUrl.searchParams.get("limit") ?? "5");
  if (!user_id)
    return NextResponse.json({ error: "user_id required" }, { status: 400 });

  const memories = await xtraceList(user_id, limit);
  return NextResponse.json({ memories });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const id = await xtraceWrite(body);
  return NextResponse.json({ id });
}
