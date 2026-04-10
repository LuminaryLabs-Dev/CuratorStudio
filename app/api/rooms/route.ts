import { NextResponse } from "next/server";
import { createRoom } from "@/lib/db";
import { RoomMeta } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    houseId?: string;
    name?: string;
    orderIndex?: number;
    description?: string;
    roomType?: string;
    roomMeta?: Partial<RoomMeta>;
  };

  if (!body.houseId || !body.name?.trim()) {
    return NextResponse.json({ error: "House and room name are required." }, { status: 400 });
  }

  return NextResponse.json(
    createRoom({
      houseId: body.houseId,
      name: body.name.trim(),
      orderIndex: body.orderIndex,
      description: body.description?.trim(),
      roomType: body.roomType?.trim(),
      roomMeta: body.roomMeta,
    }),
    { status: 201 },
  );
}
