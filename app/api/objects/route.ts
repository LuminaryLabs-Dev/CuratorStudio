import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createObject, isValidationError, listObjects } from "@/lib/db";

export const runtime = "nodejs";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const houseId = searchParams.get("houseId")?.trim() || undefined;
  return NextResponse.json(listObjects(houseId));
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const houseId = String(formData.get("houseId") ?? "").trim();
  const roomId = String(formData.get("roomId") ?? "").trim();
  const storyIds = formData
    .getAll("storyIds")
    .map((value) => String(value).trim())
    .filter(Boolean);
  const storyId = String(formData.get("storyId") ?? "").trim();
  const image = formData.get("image");

  if (storyId && !storyIds.includes(storyId)) {
    storyIds.push(storyId);
  }

  if (!title || !description || !houseId || !roomId || !(image instanceof File)) {
    return NextResponse.json(
      { error: "Title, description, image, house, and room are required." },
      { status: 400 },
    );
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const extension = path.extname(image.name) || ".png";
  const fileName = `${randomUUID()}${extension}`;
  const filePath = path.join(UPLOAD_DIR, fileName);
  const buffer = Buffer.from(await image.arrayBuffer());
  fs.writeFileSync(filePath, buffer);

  try {
    const object = createObject({
      title,
      description,
      imageUrl: `/uploads/${fileName}`,
      houseId,
      roomId,
      storyIds,
    });

    return NextResponse.json({ object }, { status: 201 });
  } catch (error) {
    if (isValidationError(error)) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    throw error;
  }
}
