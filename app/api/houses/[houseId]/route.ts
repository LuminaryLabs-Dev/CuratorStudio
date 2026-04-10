import { NextResponse } from "next/server";
import { deleteHouse, getHouseBundle } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ houseId: string }> },
) {
  const { houseId } = await params;
  const bundle = getHouseBundle(houseId);

  if (!bundle) {
    return NextResponse.json({ error: "House not found." }, { status: 404 });
  }

  return NextResponse.json(bundle);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ houseId: string }> },
) {
  const { houseId } = await params;
  const houses = deleteHouse(houseId);

  if (!houses) {
    return NextResponse.json({ error: "House not found." }, { status: 404 });
  }

  return NextResponse.json(houses);
}
