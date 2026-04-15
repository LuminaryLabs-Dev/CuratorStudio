# Curator Studio

Curator Studio is a lightweight museum experience builder for small historic homes. It combines room-level storytelling, object curation, guided tours, QR code creation, and PDF exports for docent and label printing.

## What it does

- Create and manage a house with rooms
- Upload objects, assign them to rooms, and attach images
- Write and auto-save visitor-facing stories for each room
- Build tours with drag-and-drop room ordering
- Generate room QR codes for mobile access
- Export printable PDFs for docent guides and object labels

## Key features

- Room-based story editor with autosave
- Object library and image upload support
- Guided tour builder with drag-and-drop ordering
- QR code generation for rooms
- PDF export for:
  - docent guide booklets
  - object labels
- Works as both a Next.js web app and an Electron desktop app

## Tech stack

- Next.js 16 + React 19
- Tailwind CSS 4
- Zustand for state management
- SQLite with `better-sqlite3` for local storage
- `qrcode` for room QR generation
- `pdfkit` for PDF export
- Electron for desktop packaging

## Getting started

### Prerequisites

- Node.js 18+ (recommended)
- npm

### Install dependencies

```bash
npm install
```

### Run locally as a web app

```bash
npm run dev:next
```

Then open `http://localhost:3000` in your browser.

### Run as an Electron desktop app

```bash
npm run dev
```

This starts the Electron shell and launches the built-in Next.js development server on `http://localhost:3333`.

### Build for production

Web app build only:

```bash
npm run build
```

Run the built production app:

```bash
npm start
```

### Build Electron package

```bash
npm run build:electron
```

This creates a packaged desktop application in `dist/`.

## Database and uploads

- SQLite database: `data/curator-studio.db`
- Uploaded images: `public/uploads`

The application initializes with a sample `Smith House` project on first launch.

## Important routes

### App routes

- Dashboard: `/`
- House room page: `/house/:houseId/room/:roomId`

### API routes

- Houses: `/api/houses`
- Single house: `/api/houses/:houseId`
- Rooms: `/api/rooms`
- Room image upload: `/api/rooms/:roomId/image`
- Stories: `/api/stories`
- Tours: `/api/tours`
- Objects: `/api/objects`
- QR code generation: `/api/qr/:roomId`
- Docent PDF export: `/api/pdf/docent/:houseId`
- Labels PDF export: `/api/pdf/labels/:houseId`

## Project structure

- `app/` — Next.js application routes and API endpoints
- `components/` — UI components used across the app
- `lib/` — shared utilities for database, PDF generation, and data handling
- `main/` — Electron main process entry point
- `public/` — static assets and uploaded files
- `data/` — local SQLite database files
- `stores/` — Zustand application state store

## Notes

- Electron sets the local application data path using the OS user data folder.
- PDF generation uses `pdfkit`, so exported document styling is handled in `lib/pdf.ts`.
- The app is intentionally lightweight and designed for proof-of-concept museum workflows.

## Troubleshooting

If you run into issues:

```bash
npm run lint
npm run build
```

If the Electron app cannot start, confirm that dependencies are installed and that no other service is using the app ports.
