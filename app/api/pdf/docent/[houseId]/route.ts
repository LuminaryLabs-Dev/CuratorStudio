import { NextResponse } from "next/server";
import { getHouseBundle } from "@/lib/db";
import { generateDocentPdf } from "@/lib/pdf";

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

  const pdf = await generateDocentPdf(bundle);

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${bundle.house.name.replace(/\s+/g, "-").toLowerCase()}-docent-guide.pdf"`,
    },
  });
}
