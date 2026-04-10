import { NextResponse } from "next/server";
import { createHouse, listHouses } from "@/lib/db";
import { HouseSourceType, ImportedHouseDetail } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(listHouses());
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    name?: string;
    location?: string;
    roomNames?: string[];
    sourceType?: HouseSourceType;
    sourceId?: string;
    sourceUrl?: string;
    sourcePayload?: ImportedHouseDetail | null;
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "House name is required." }, { status: 400 });
  }

  const house = createHouse({
    name: body.name.trim(),
    location: body.location?.trim() ?? "",
    roomNames: body.roomNames ?? [],
    sourceType: body.sourceType,
    sourceId: body.sourceId,
    sourceUrl: body.sourceUrl,
    sourcePayload: body.sourcePayload ?? null,
  });

  return NextResponse.json(house, { status: 201 });
}
