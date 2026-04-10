import { NextResponse } from "next/server";
import { searchHabs } from "@/lib/habs";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";

  if (query.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const results = await searchHabs(query);
  return NextResponse.json({ results });
}
