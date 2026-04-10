import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getRoomUrlPath } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;
  const roomPath = getRoomUrlPath(roomId);

  if (!roomPath) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  const targetUrl = new URL(roomPath, request.url).toString();
  const svg = await QRCode.toString(targetUrl, {
    errorCorrectionLevel: "M",
    type: "svg",
    width: 320,
    margin: 1,
    color: {
      dark: "#3f231b",
      light: "#fdf7ef",
    },
  });

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "no-store",
    },
  });
}

