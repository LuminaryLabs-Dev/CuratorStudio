import { NextResponse } from "next/server";
import { createStory, isValidationError } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    roomId?: string;
    title?: string;
    narrative?: string;
    promptData?: Record<string, string>;
    objectIds?: string[];
  };

  if (!body.roomId) {
    return NextResponse.json({ error: "Room is required." }, { status: 400 });
  }

  try {
    return NextResponse.json(
      createStory({
        roomId: body.roomId,
        title: body.title,
        narrative: body.narrative,
        promptData: body.promptData,
        objectIds: body.objectIds,
      }),
      { status: 201 },
    );
  } catch (error) {
    if (isValidationError(error)) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    throw error;
  }
}
