import { NextResponse } from "next/server";
import { getHabsDetail } from "@/lib/habs";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sourceId: string }> },
) {
  const { sourceId } = await params;
  const detail = await getHabsDetail(sourceId);
  return NextResponse.json(detail);
}
