import PDFDocument from "pdfkit";
import { HouseBundle } from "@/lib/types";

function bufferPdf(render: (doc: PDFKit.PDFDocument) => void) {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      margin: 48,
      size: "LETTER",
    });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    render(doc);
    doc.end();
  });
}

function addSectionTitle(doc: PDFKit.PDFDocument, text: string) {
  doc
    .moveDown()
    .font("Helvetica-Bold")
    .fontSize(16)
    .fillColor("#6f2e2a")
    .text(text);
}

function addBody(doc: PDFKit.PDFDocument, text: string) {
  doc
    .moveDown(0.35)
    .font("Helvetica")
    .fontSize(11)
    .fillColor("#1f1a17")
    .text(text, {
      lineGap: 2,
    });
}

export async function generateDocentPdf(bundle: HouseBundle) {
  return bufferPdf((doc) => {
    doc.font("Helvetica-Bold").fontSize(24).fillColor("#1f1a17").text(bundle.house.name);
    addBody(
      doc,
      bundle.house.location
        ? `Docent Guide for ${bundle.house.location}`
        : "Docent Guide",
    );

    bundle.rooms.forEach((room, index) => {
      if (index > 0) {
        doc.addPage();
      }

      addSectionTitle(doc, `Room ${index + 1}: ${room.name}`);
      addBody(
        doc,
        room.description || "Add a short room description in the editor to help docents orient themselves.",
      );
      if (room.room_type) {
        addBody(doc, `Room type: ${room.room_type}`);
      }
      if (room.room_meta.periodLabel) {
        addBody(doc, `Period: ${room.room_meta.periodLabel}`);
      }
      if (room.room_meta.visitorHighlights.length > 0) {
        addSectionTitle(doc, "Visitor Highlights");
        room.room_meta.visitorHighlights.forEach((highlight) => {
          addBody(doc, `- ${highlight}`);
        });
      }
      if (room.room_meta.accessibilityNotes) {
        addSectionTitle(doc, "Accessibility Notes");
        addBody(doc, room.room_meta.accessibilityNotes);
      }
      if (room.room_meta.docentTips) {
        addSectionTitle(doc, "Docent Tips");
        addBody(doc, room.room_meta.docentTips);
      }

      const roomArtifactMap = new Map(room.objects.map((object) => [object.id, object]));
      room.stories.forEach((story) => {
        story.objects.forEach((object) => roomArtifactMap.set(object.id, object));
      });
      const roomArtifacts = Array.from(roomArtifactMap.values());

      if (roomArtifacts.length > 0) {
        addSectionTitle(doc, "Artifact Summary");
        roomArtifacts.forEach((object) => {
          addBody(doc, `${object.title}: ${object.description}`);
        });
      }

      room.stories.forEach((story) => {
        addSectionTitle(doc, story.title || "Story");
        addBody(doc, story.narrative || "No summary has been added yet.");

        const talkingPoints = Object.values(story.prompt_data).filter(Boolean);
        if (talkingPoints.length > 0) {
          addSectionTitle(doc, "Key Talking Points");
          talkingPoints.forEach((point) => {
            addBody(doc, `• ${point}`);
          });
        }
      });
    });
  });
}

export async function generateLabelsPdf(bundle: HouseBundle) {
  return bufferPdf((doc) => {
    doc.font("Helvetica-Bold").fontSize(24).fillColor("#1f1a17").text(`${bundle.house.name} Object Labels`);
    addBody(doc, "Print and cut these simple object labels for gallery use.");

    const groupedObjects = bundle.rooms.map((room) => {
      const objectMap = new Map(room.objects.map((object) => [object.id, object]));
      room.stories.forEach((story) => {
        story.objects.forEach((object) => objectMap.set(object.id, object));
      });

      return {
        roomName: room.name,
        objects: Array.from(objectMap.values()),
      };
    });
    const objects = groupedObjects.flatMap((group) =>
      group.objects.map((object) => ({ ...object, roomName: group.roomName })),
    );

    if (objects.length === 0) {
      addSectionTitle(doc, "No Objects Yet");
      addBody(doc, "Add at least one object to generate printable labels.");
      return;
    }

    doc.moveDown(0.5);
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const cardWidth = 260;
    const cardHeight = 120;
    const gutter = 18;
    const labelsPerRow = Math.max(1, Math.floor((pageWidth + gutter) / (cardWidth + gutter)));
    let x = doc.x;
    let y = doc.y;
    let column = 0;

    objects.forEach((object, index) => {
      if (column >= labelsPerRow) {
        column = 0;
        x = doc.x;
        y += cardHeight + gutter;
      }

      if (y + cardHeight > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
        x = doc.x;
        y = doc.y;
        column = 0;
      }

      doc.save();
      doc.roundedRect(x, y, cardWidth, cardHeight, 14).fillColor("#fbf6f1").fill();
      doc.fillColor("#6f2e2a").rect(x, y, 8, cardHeight).fill();
      doc.restore();

      const titleTop = y + 12;
      doc.font("Helvetica-Bold").fontSize(14).fillColor("#1f1a17").text(object.title, x + 14, titleTop, {
        width: cardWidth - 28,
        lineGap: 2,
      });

      doc.font("Helvetica").fontSize(9).fillColor("#6f2e2a").text(object.roomName.toUpperCase(), {
        width: cardWidth - 28,
        lineGap: 1.5,
      });

      doc.moveDown(0.25);
      doc.font("Helvetica").fontSize(10).fillColor("#1f1a17").text(object.description || "No description provided.", {
        width: cardWidth - 28,
        lineGap: 2,
      });

      doc.moveTo(x + 14, y + cardHeight - 16)
        .lineTo(x + cardWidth - 14, y + cardHeight - 16)
        .lineWidth(0.5)
        .strokeColor("#d2c6b8")
        .stroke();

      x += cardWidth + gutter;
      column += 1;
    });
  });
}
