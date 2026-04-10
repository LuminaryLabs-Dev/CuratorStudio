import { NextResponse } from "next/server";
import { updateRoom } from "@/lib/db";
import { RoomMeta } from "@/lib/types";

export const runtime = "nodejs";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;
  const body = (await request.json()) as {
    name?: string;
    order_index?: number;
    description?: string;
    room_type?: string;
    room_meta?: Partial<RoomMeta>;
  };

  const room = updateRoom(roomId, body);

  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  return NextResponse.json(room);
}
