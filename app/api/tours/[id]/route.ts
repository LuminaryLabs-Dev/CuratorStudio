import { NextResponse } from "next/server";
import { updateTour } from "@/lib/db";

export const runtime = "nodejs";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = (await request.json()) as {
    name?: string;
    roomIds?: string[];
  };

  const result = updateTour(id, body);

  if (!result?.tour) {
    return NextResponse.json({ error: "Tour not found." }, { status: 404 });
  }

  return NextResponse.json(result.tour);
}

