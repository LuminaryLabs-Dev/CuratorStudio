import { NextResponse } from "next/server";
import { createTour } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    houseId?: string;
    name?: string;
    roomIds?: string[];
  };

  if (!body.houseId || !body.name?.trim()) {
    return NextResponse.json({ error: "House and tour name are required." }, { status: 400 });
  }

  return NextResponse.json(
    createTour({
      houseId: body.houseId,
      name: body.name.trim(),
      roomIds: body.roomIds,
    }),
    { status: 201 },
  );
}

