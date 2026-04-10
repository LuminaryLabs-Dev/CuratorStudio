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
    const objects = groupedObjects.flatMap((group) => group.objects);

    if (objects.length === 0) {
      addSectionTitle(doc, "No Objects Yet");
      addBody(doc, "Add at least one object to generate printable labels.");
      return;
    }

    groupedObjects.forEach((group, groupIndex) => {
      if (group.objects.length === 0) {
        return;
      }

      if (groupIndex > 0) {
        doc.addPage();
      }

      addSectionTitle(doc, group.roomName);

      group.objects.forEach((object, index) => {
        if (index > 0) {
          doc.moveDown(1.25);
        }

        doc
          .roundedRect(doc.x, doc.y, 500, 84, 10)
          .lineWidth(1)
          .strokeColor("#c7b9a5")
          .stroke();
        doc.moveUp();
        doc.moveDown(0.8);
        doc.font("Helvetica-Bold").fontSize(14).fillColor("#6f2e2a").text(object.title, 62, doc.y);
        doc.moveDown(0.3);
        doc.font("Helvetica").fontSize(11).fillColor("#1f1a17").text(object.description, 62, doc.y, {
          width: 456,
        });
      });
    });
  });
}
