import { NextResponse } from "next/server";
import { listToursByHouse } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ houseId: string }> },
) {
  const { houseId } = await params;
  return NextResponse.json(listToursByHouse(houseId));
}

