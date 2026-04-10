import { NextResponse } from "next/server";
import { listStoriesByRoom } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;
  return NextResponse.json(listStoriesByRoom(roomId));
}

