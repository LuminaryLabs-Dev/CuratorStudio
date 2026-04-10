import { NextResponse } from "next/server";
import { listObjectsByHouse } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ houseId: string }> },
) {
  const { houseId } = await params;
  return NextResponse.json(listObjectsByHouse(houseId));
}
