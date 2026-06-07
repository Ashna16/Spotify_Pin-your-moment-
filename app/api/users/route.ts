import { NextRequest, NextResponse } from "next/server";
import { createUser, getUser } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export const runtime = "edge";
export async function POST(req: NextRequest) {
  const { display_name, id } = await req.json();
  const userId = id ?? uuidv4();
  const user = await createUser(userId, display_name);
  return NextResponse.json(user);
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const user = await getUser(id);
  if (!user) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(user);
}
