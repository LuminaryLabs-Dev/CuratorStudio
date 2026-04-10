# Curator Studio

Curator Studio is a simple MVP for small historic house museums to build room-based visitor experiences. It supports:

- creating a house and selecting rooms
- writing prompt-based stories with autosave
- uploading and attaching objects
- building 1-2 tours with drag-and-drop room order
- generating room QR codes
- exporting docent-guide and label PDFs

## Stack

- Next.js 16 + React 19
- Tailwind CSS 4
- Zustand
- SQLite via `better-sqlite3`
- `qrcode` for room QR output
- `pdfkit` for docent and label exports

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Production check

```bash
npm run lint
npm run build
```

## Data + files

- SQLite database: `data/curator-studio.db`
- Uploaded images: `public/uploads`

The app seeds a sample `Smith House` project on first run.

## Key routes

- Dashboard: `/`
- Mobile room page: `/house/:houseId/room/:roomId`
- Houses API: `/api/houses`
- QR API: `/api/qr/:roomId`
- Docent PDF: `/api/pdf/docent/:houseId`
- Labels PDF: `/api/pdf/labels/:houseId`
