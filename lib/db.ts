import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  CreateHousePayload,
  CreateObjectPayload,
  CreateRoomPayload,
  CreateStoryPayload,
  CreateTourPayload,
  EMPTY_ROOM_META,
  House,
  HouseBundle,
  HouseProgressSummary,
  HouseSourceType,
  MuseumObject,
  Room,
  RoomMeta,
  Story,
  Tour,
  UpdateObjectPayload,
  UpdateRoomPayload,
  UpdateStoryPayload,
} from "@/lib/types";

const DATA_DIR = process.env.CURATOR_DATA_DIR || path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "curator-studio.db");

type RowValue = string | number | null;
type QueryRow = Record<string, RowValue>;

declare global {
  var curatorDb: Database.Database | undefined;
}

class ValidationError extends Error {}

function ensureDatabaseFile() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function cleanString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function cleanStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => cleanString(entry))
    .filter(Boolean);
}

function parseJsonObject<T>(value: RowValue, fallback: T) {
  if (typeof value !== "string" || value.trim() === "") {
    return fallback;
  }

  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function parsePromptData(value: RowValue) {
  return parseJsonObject<Record<string, string>>(value, {});
}

function normalizeRoomMeta(value: unknown): RoomMeta {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Partial<RoomMeta>)
      : {};

  return {
    periodLabel: cleanString(source.periodLabel),
    heroImageUrl: cleanString(source.heroImageUrl),
    visitorHighlights: cleanStringArray(source.visitorHighlights),
    accessibilityNotes: cleanString(source.accessibilityNotes),
    docentTips: cleanString(source.docentTips),
    featuredArtifacts: cleanStringArray(source.featuredArtifacts),
  };
}

function parseRoomMeta(value: RowValue) {
  return normalizeRoomMeta(parseJsonObject<Partial<RoomMeta>>(value, EMPTY_ROOM_META));
}

function tableHasColumn(db: Database.Database, tableName: string, columnName: string) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{
    name: string;
  }>;

  return columns.some((column) => column.name === columnName);
}

function ensureColumn(
  db: Database.Database,
  tableName: string,
  columnName: string,
  definition: string,
) {
  if (!tableHasColumn(db, tableName, columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

function getDb() {
  if (!global.curatorDb) {
    ensureDatabaseFile();
    const db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    global.curatorDb = db;
  }

  initialize(global.curatorDb);
  return global.curatorDb;
}

function initialize(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS houses (
      id UUID PRIMARY KEY,
      name TEXT,
      location TEXT,
      created_at TIMESTAMP,
      source_type TEXT,
      source_id TEXT,
      source_url TEXT,
      source_payload JSONB
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id UUID PRIMARY KEY,
      house_id UUID REFERENCES houses(id),
      name TEXT,
      order_index INT,
      description TEXT,
      room_type TEXT,
      room_meta JSONB
    );

    CREATE TABLE IF NOT EXISTS stories (
      id UUID PRIMARY KEY,
      room_id UUID REFERENCES rooms(id),
      title TEXT,
      narrative TEXT,
      prompt_data JSONB
    );

    CREATE TABLE IF NOT EXISTS objects (
      id UUID PRIMARY KEY,
      house_id UUID REFERENCES houses(id),
      title TEXT,
      description TEXT,
      image_url TEXT
    );

    CREATE TABLE IF NOT EXISTS story_objects (
      id UUID PRIMARY KEY,
      story_id UUID REFERENCES stories(id),
      object_id UUID REFERENCES objects(id)
    );

    CREATE TABLE IF NOT EXISTS room_objects (
      id UUID PRIMARY KEY,
      room_id UUID REFERENCES rooms(id),
      object_id UUID REFERENCES objects(id) UNIQUE
    );

    CREATE TABLE IF NOT EXISTS tours (
      id UUID PRIMARY KEY,
      house_id UUID REFERENCES houses(id),
      name TEXT
    );

    CREATE TABLE IF NOT EXISTS tour_rooms (
      id UUID PRIMARY KEY,
      tour_id UUID REFERENCES tours(id),
      room_id UUID REFERENCES rooms(id),
      order_index INT
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_story_objects_story_object
    ON story_objects(story_id, object_id);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_room_objects_object
    ON room_objects(object_id);
  `);

  ensureColumn(db, "rooms", "room_type", "TEXT DEFAULT ''");
  ensureColumn(db, "rooms", "room_meta", "JSONB DEFAULT '{}'");
  ensureColumn(db, "objects", "house_id", "UUID REFERENCES houses(id)");
  ensureColumn(db, "houses", "source_type", "TEXT");
  ensureColumn(db, "houses", "source_id", "TEXT");
  ensureColumn(db, "houses", "source_url", "TEXT");
  ensureColumn(db, "houses", "source_payload", "JSONB");

  backfillExistingObjects(db);
  seedIfEmpty(db);
}

function backfillExistingObjects(db: Database.Database) {
  const objects = db.prepare("SELECT id, house_id FROM objects").all() as QueryRow[];
  const findDerivedRoom = db.prepare(
    `SELECT rooms.id as room_id, rooms.house_id as house_id
     FROM story_objects
     JOIN stories ON stories.id = story_objects.story_id
     JOIN rooms ON rooms.id = stories.room_id
     WHERE story_objects.object_id = ?
     ORDER BY stories.rowid ASC
     LIMIT 1`,
  );
  const findExistingRoom = db.prepare(
    `SELECT rooms.id as room_id, rooms.house_id as house_id
     FROM room_objects
     JOIN rooms ON rooms.id = room_objects.room_id
     WHERE room_objects.object_id = ?
     LIMIT 1`,
  );
  const updateObjectHouse = db.prepare("UPDATE objects SET house_id = ? WHERE id = ?");
  const insertRoomObject = db.prepare(
    "INSERT OR IGNORE INTO room_objects (id, room_id, object_id) VALUES (@id, @room_id, @object_id)",
  );

  const transaction = db.transaction(() => {
    objects.forEach((object) => {
      const objectId = String(object.id);
      const existingRoom = findExistingRoom.get(objectId) as QueryRow | undefined;
      const derivedRoom =
        existingRoom ??
        (findDerivedRoom.get(objectId) as QueryRow | undefined);

      if (!existingRoom && derivedRoom?.room_id) {
        insertRoomObject.run({
          id: randomUUID(),
          room_id: String(derivedRoom.room_id),
          object_id: objectId,
        });
      }

      if (!cleanString(object.house_id) && derivedRoom?.house_id) {
        updateObjectHouse.run(String(derivedRoom.house_id), objectId);
      }
    });
  });

  transaction();
}

function seedIfEmpty(db: Database.Database) {
  const seedState = db.prepare("SELECT value FROM app_meta WHERE key = 'seed_version'").get() as
    | { value?: string }
    | undefined;

  if (seedState?.value) {
    return;
  }

  const houseCount = db.prepare("SELECT COUNT(*) as count FROM houses").get() as {
    count: number;
  };

  if (houseCount.count > 0) {
    db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('seed_version', '1')").run();
    return;
  }

  const houseId = randomUUID();
  const parlorId = randomUUID();
  const kitchenId = randomUUID();
  const storyId = randomUUID();
  const objectId = randomUUID();
  const tourId = randomUUID();

  const transaction = db.transaction(() => {
    db.prepare(
      `INSERT INTO houses (id, name, location, created_at, source_type, source_id, source_url, source_payload)
       VALUES (@id, @name, @location, @created_at, @source_type, @source_id, @source_url, @source_payload)`,
    ).run({
      id: houseId,
      name: "Smith House",
      location: "New England",
      created_at: new Date().toISOString(),
      source_type: "manual",
      source_id: null,
      source_url: null,
      source_payload: null,
    });

    db.prepare(
      `INSERT INTO rooms (id, house_id, name, order_index, description, room_type, room_meta)
       VALUES (@id, @house_id, @name, @order_index, @description, @room_type, @room_meta)`,
    ).run({
      id: parlorId,
      house_id: houseId,
      name: "Parlor",
      order_index: 0,
      description: "A welcoming space for gathering, receiving guests, and sharing family stories.",
      room_type: "Reception room",
      room_meta: JSON.stringify({
        ...EMPTY_ROOM_META,
        periodLabel: "c. 1820s",
        visitorHighlights: [
          "Notice how seating directs conversation toward the hearth.",
          "Decorative objects signal the family's social aspirations.",
        ],
        docentTips: "Invite visitors to compare formal entertaining here with labor in the kitchen.",
      }),
    });

    db.prepare(
      `INSERT INTO rooms (id, house_id, name, order_index, description, room_type, room_meta)
       VALUES (@id, @house_id, @name, @order_index, @description, @room_type, @room_meta)`,
    ).run({
      id: kitchenId,
      house_id: houseId,
      name: "Kitchen",
      order_index: 1,
      description: "The working heart of the house, where labor and family rhythms came together.",
      room_type: "Work room",
      room_meta: JSON.stringify({
        ...EMPTY_ROOM_META,
        periodLabel: "c. 1820s",
        accessibilityNotes: "This room route includes a narrow threshold at the entry.",
      }),
    });

    db.prepare(
      "INSERT INTO stories (id, room_id, title, narrative, prompt_data) VALUES (@id, @room_id, @title, @narrative, @prompt_data)",
    ).run({
      id: storyId,
      room_id: parlorId,
      title: "Daily Life",
      narrative:
        "This room was used for receiving guests, sharing news, and marking important family moments.",
      prompt_data: JSON.stringify({
        "What happened in this room?":
          "Neighbors visited, letters were read aloud, and important conversations took place here.",
        "Who used this space?":
          "The family and their guests, especially during social calls and evening gatherings.",
        "What should visitors notice?":
          "Notice how the furnishings signal both hospitality and status in a formal room.",
      }),
    });

    db.prepare(
      "INSERT INTO objects (id, house_id, title, description, image_url) VALUES (@id, @house_id, @title, @description, @image_url)",
    ).run({
      id: objectId,
      house_id: houseId,
      title: "Tea service",
      description: "A silver tea service that helped make hospitality visible in the parlor.",
      image_url: "https://images.unsplash.com/photo-1514351542626-7a1f8e6e165d?auto=format&fit=crop&w=1200&q=80",
    });

    db.prepare(
      "INSERT INTO room_objects (id, room_id, object_id) VALUES (@id, @room_id, @object_id)",
    ).run({
      id: randomUUID(),
      room_id: parlorId,
      object_id: objectId,
    });

    db.prepare(
      "INSERT INTO story_objects (id, story_id, object_id) VALUES (@id, @story_id, @object_id)",
    ).run({
      id: randomUUID(),
      story_id: storyId,
      object_id: objectId,
    });

    db.prepare("INSERT INTO tours (id, house_id, name) VALUES (@id, @house_id, @name)").run({
      id: tourId,
      house_id: houseId,
      name: "Main Tour",
    });

    [parlorId, kitchenId].forEach((roomId, index) => {
      db.prepare(
        "INSERT INTO tour_rooms (id, tour_id, room_id, order_index) VALUES (@id, @tour_id, @room_id, @order_index)",
      ).run({
        id: randomUUID(),
        tour_id: tourId,
        room_id: roomId,
        order_index: index,
      });
    });
  });

  transaction();
  db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('seed_version', '1')").run();
}

function mapHouse(row: QueryRow): House {
  const sourceType = cleanString(row.source_type);

  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    location: String(row.location ?? ""),
    created_at: String(row.created_at ?? ""),
    source_type: (sourceType || null) as HouseSourceType | null,
    source_id: cleanString(row.source_id) || null,
    source_url: cleanString(row.source_url) || null,
  };
}

function buildRoomMissingFields(room: {
  name: string;
  description: string;
  room_type: string;
  storyCount: number;
}) {
  const missingFields: string[] = [];

  if (!room.name.trim()) {
    missingFields.push("room name");
  }
  if (!room.description.trim()) {
    missingFields.push("description");
  }
  if (!room.room_type.trim()) {
    missingFields.push("room type");
  }
  if (room.storyCount === 0) {
    missingFields.push("at least one story");
  }

  return missingFields;
}

function buildStoryMissingFields(story: {
  title: string;
  narrative: string;
  answeredPromptCount: number;
}) {
  const missingFields: string[] = [];

  if (!story.title.trim()) {
    missingFields.push("title");
  }
  if (!story.narrative.trim()) {
    missingFields.push("narrative");
  }
  if (story.answeredPromptCount < 2) {
    missingFields.push("two answered prompts");
  }

  return missingFields;
}

function buildObjectMissingFields(object: {
  title: string;
  description: string;
  image_url: string;
  room_id: string | null;
}) {
  const missingFields: string[] = [];

  if (!object.title.trim()) {
    missingFields.push("title");
  }
  if (!object.description.trim()) {
    missingFields.push("description");
  }
  if (!object.image_url.trim()) {
    missingFields.push("image");
  }
  if (!object.room_id) {
    missingFields.push("room link");
  }

  return missingFields;
}

function getCompletionStatus(missingFields: string[]) {
  if (missingFields.length === 0) {
    return "complete" as const;
  }

  return missingFields.length >= 3 ? ("missing" as const) : ("in_progress" as const);
}

function getHouseIdForRoom(roomId: string) {
  const db = getDb();
  const row = db.prepare("SELECT house_id FROM rooms WHERE id = ?").get(roomId) as
    | { house_id?: string }
    | undefined;

  return row?.house_id ? String(row.house_id) : null;
}

function getRoomRecord(roomId: string) {
  const db = getDb();
  const row = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId) as QueryRow | undefined;

  if (!row) {
    return null;
  }

  return {
    id: String(row.id),
    house_id: String(row.house_id ?? ""),
    name: String(row.name ?? ""),
    order_index: Number(row.order_index ?? 0),
    description: String(row.description ?? ""),
    room_type: String(row.room_type ?? ""),
    room_meta: parseRoomMeta(row.room_meta),
  };
}

function ensureRoomBelongsToHouse(db: Database.Database, roomId: string, houseId: string) {
  const row = db
    .prepare("SELECT id FROM rooms WHERE id = ? AND house_id = ?")
    .get(roomId, houseId) as QueryRow | undefined;

  if (!row) {
    throw new ValidationError("Selected room does not belong to this house.");
  }
}

function ensureStoriesBelongToRoom(db: Database.Database, roomId: string, storyIds: string[]) {
  if (storyIds.length === 0) {
    return;
  }

  const placeholders = storyIds.map(() => "?").join(", ");
  const rows = db
    .prepare(`SELECT id FROM stories WHERE room_id = ? AND id IN (${placeholders})`)
    .all(roomId, ...storyIds) as QueryRow[];

  if (rows.length !== storyIds.length) {
    throw new ValidationError("Artifacts can only attach to stories in the same room.");
  }
}

function syncStoryObjects(
  db: Database.Database,
  storyId: string,
  roomId: string,
  objectIds: string[],
) {
  const nextObjectIds = Array.from(new Set(objectIds.map((id) => cleanString(id)).filter(Boolean)));

  if (nextObjectIds.length > 0) {
    const placeholders = nextObjectIds.map(() => "?").join(", ");
    const rows = db
      .prepare(
        `SELECT objects.id
         FROM objects
         JOIN room_objects ON room_objects.object_id = objects.id
         WHERE room_objects.room_id = ? AND objects.id IN (${placeholders})`,
      )
      .all(roomId, ...nextObjectIds) as QueryRow[];

    if (rows.length !== nextObjectIds.length) {
      throw new ValidationError("Stories can only attach artifacts already linked to this room.");
    }
  }

  db.prepare("DELETE FROM story_objects WHERE story_id = ?").run(storyId);
  nextObjectIds.forEach((objectId) => {
    db.prepare(
      "INSERT INTO story_objects (id, story_id, object_id) VALUES (@id, @story_id, @object_id)",
    ).run({
      id: randomUUID(),
      story_id: storyId,
      object_id: objectId,
    });
  });
}

function syncObjectLinks(
  db: Database.Database,
  objectId: string,
  roomId: string,
  storyIds: string[],
) {
  const uniqueStoryIds = Array.from(new Set(storyIds.map((id) => cleanString(id)).filter(Boolean)));
  const room = getRoomRecord(roomId);

  if (!room) {
    throw new ValidationError("Room not found.");
  }

  ensureStoriesBelongToRoom(db, roomId, uniqueStoryIds);

  db.prepare("DELETE FROM room_objects WHERE object_id = ?").run(objectId);
  db.prepare("DELETE FROM story_objects WHERE object_id = ?").run(objectId);

  db.prepare(
    "INSERT INTO room_objects (id, room_id, object_id) VALUES (@id, @room_id, @object_id)",
  ).run({
    id: randomUUID(),
    room_id: roomId,
    object_id: objectId,
  });

  uniqueStoryIds.forEach((storyId) => {
    db.prepare(
      "INSERT INTO story_objects (id, story_id, object_id) VALUES (@id, @story_id, @object_id)",
    ).run({
      id: randomUUID(),
      story_id: storyId,
      object_id: objectId,
    });
  });

  db.prepare("UPDATE objects SET house_id = ? WHERE id = ?").run(room.house_id, objectId);
}

function assembleHouseBundle(houseId: string): HouseBundle | null {
  const db = getDb();
  const houseRow = db.prepare("SELECT * FROM houses WHERE id = ?").get(houseId) as
    | QueryRow
    | undefined;

  if (!houseRow) {
    return null;
  }

  const house = mapHouse(houseRow);
  const roomRows = db
    .prepare("SELECT * FROM rooms WHERE house_id = ? ORDER BY order_index ASC, name ASC")
    .all(houseId) as QueryRow[];
  const storyRows = db
    .prepare(
      `SELECT stories.*
       FROM stories
       JOIN rooms ON rooms.id = stories.room_id
       WHERE rooms.house_id = ?
       ORDER BY rooms.order_index ASC, stories.rowid ASC`,
    )
    .all(houseId) as QueryRow[];
  const objectRows = db
    .prepare(
      `SELECT objects.*, room_objects.room_id, rooms.name as room_name
       FROM objects
       LEFT JOIN room_objects ON room_objects.object_id = objects.id
       LEFT JOIN rooms ON rooms.id = room_objects.room_id
       WHERE objects.house_id = ?
       ORDER BY rooms.order_index ASC, objects.title ASC`,
    )
    .all(houseId) as QueryRow[];
  const storyObjectRows = db
    .prepare(
      `SELECT story_objects.story_id, story_objects.object_id
       FROM story_objects
       JOIN objects ON objects.id = story_objects.object_id
       WHERE objects.house_id = ?`,
    )
    .all(houseId) as QueryRow[];
  const tourRows = db
    .prepare("SELECT * FROM tours WHERE house_id = ? ORDER BY rowid ASC")
    .all(houseId) as QueryRow[];
  const tourRoomRows = db
    .prepare(
      `SELECT tour_rooms.tour_id, tour_rooms.order_index, rooms.*
       FROM tour_rooms
       JOIN tours ON tours.id = tour_rooms.tour_id
       JOIN rooms ON rooms.id = tour_rooms.room_id
       WHERE tours.house_id = ?
       ORDER BY tour_rooms.order_index ASC`,
    )
    .all(houseId) as QueryRow[];

  const storyRoomById = new Map<string, string>();
  storyRows.forEach((row) => {
    storyRoomById.set(String(row.id), String(row.room_id));
  });

  const objectsById = new Map<string, MuseumObject>();
  objectRows.forEach((row) => {
    const roomId = cleanString(row.room_id) || null;
    const missingFields = buildObjectMissingFields({
      title: String(row.title ?? ""),
      description: String(row.description ?? ""),
      image_url: String(row.image_url ?? ""),
      room_id: roomId,
    });

    objectsById.set(String(row.id), {
      id: String(row.id),
      title: String(row.title ?? ""),
      description: String(row.description ?? ""),
      image_url: String(row.image_url ?? ""),
      house_id: cleanString(row.house_id) || null,
      room_id: roomId,
      room_name: String(row.room_name ?? ""),
      story_ids: [],
      linked_story_count: 0,
      status: getCompletionStatus(missingFields),
      missingFields,
    });
  });

  storyObjectRows.forEach((row) => {
    const storyId = String(row.story_id);
    const objectId = String(row.object_id);
    const object = objectsById.get(objectId);

    if (!object) {
      return;
    }

    if (object.room_id && storyRoomById.get(storyId) !== object.room_id) {
      return;
    }

    if (!object.story_ids.includes(storyId)) {
      object.story_ids.push(storyId);
      object.linked_story_count = object.story_ids.length;
    }
  });

  const storiesByRoomId = new Map<string, Story[]>();
  storyRows.forEach((row) => {
    const roomId = String(row.room_id);
    const storyObjects = Array.from(objectsById.values()).filter((object) =>
      object.story_ids.includes(String(row.id)),
    );
    const answeredPromptCount = Object.values(parsePromptData(row.prompt_data)).filter(
      (entry) => cleanString(entry).length > 0,
    ).length;
    const missingFields = buildStoryMissingFields({
      title: String(row.title ?? ""),
      narrative: String(row.narrative ?? ""),
      answeredPromptCount,
    });
    const story: Story = {
      id: String(row.id),
      room_id: roomId,
      title: String(row.title ?? ""),
      narrative: String(row.narrative ?? ""),
      prompt_data: parsePromptData(row.prompt_data),
      objects: storyObjects,
      answeredPromptCount,
      status: getCompletionStatus(missingFields),
      missingFields,
    };

    const currentStories = storiesByRoomId.get(roomId) ?? [];
    currentStories.push(story);
    storiesByRoomId.set(roomId, currentStories);
  });

  const rooms = roomRows.map((row) => {
    const roomId = String(row.id);
    const roomStories = storiesByRoomId.get(roomId) ?? [];
    const roomMeta = parseRoomMeta(row.room_meta);
    const roomObjects = Array.from(objectsById.values()).filter((object) => object.room_id === roomId);
    const featuredIndex = new Map(roomMeta.featuredArtifacts.map((id, index) => [id, index]));
    roomObjects.sort((left, right) => {
      const leftFeatured = featuredIndex.get(left.id);
      const rightFeatured = featuredIndex.get(right.id);

      if (leftFeatured !== undefined || rightFeatured !== undefined) {
        return (leftFeatured ?? Number.MAX_SAFE_INTEGER) - (rightFeatured ?? Number.MAX_SAFE_INTEGER);
      }

      return left.title.localeCompare(right.title);
    });

    const missingFields = buildRoomMissingFields({
      name: String(row.name ?? ""),
      description: String(row.description ?? ""),
      room_type: String(row.room_type ?? ""),
      storyCount: roomStories.length,
    });

    return {
      id: roomId,
      house_id: String(row.house_id),
      name: String(row.name ?? ""),
      order_index: Number(row.order_index ?? 0),
      description: String(row.description ?? ""),
      room_type: String(row.room_type ?? ""),
      room_meta: roomMeta,
      objects: roomObjects,
      status: getCompletionStatus(missingFields),
      missingFields,
      stories: roomStories,
    };
  });

  const roomLookup = new Map(rooms.map((room) => [room.id, room]));
  const tours: Tour[] = tourRows.map((row) => {
    const tourRooms = tourRoomRows.reduce<Room[]>((accumulator, tourRoomRow) => {
      if (String(tourRoomRow.tour_id) !== String(row.id)) {
        return accumulator;
      }

      const room = roomLookup.get(String(tourRoomRow.id));

      if (room) {
        accumulator.push(room);
      }

      return accumulator;
    }, []);

    return {
      id: String(row.id),
      house_id: String(row.house_id),
      name: String(row.name ?? ""),
      rooms: tourRooms,
      status: cleanString(row.name) && tourRooms.length > 0 ? "complete" : "in_progress",
    };
  });

  const progress = buildProgressSummary({
    rooms,
    objects: Array.from(objectsById.values()),
    tours,
  });

  return {
    house,
    rooms,
    objects: Array.from(objectsById.values()),
    tours,
    progress,
  };
}

function buildProgressSummary(input: {
  rooms: Array<Room & { stories: Story[] }>;
  objects: MuseumObject[];
  tours: Tour[];
}): HouseProgressSummary {
  const stories = input.rooms.flatMap((room) => room.stories);
  const roomsComplete = input.rooms.filter((room) => room.status === "complete").length;
  const storiesComplete = stories.filter((story) => story.status === "complete").length;
  const artifactsComplete = input.objects.filter((object) => object.status === "complete").length;
  const toursComplete = input.tours.filter((tour) => tour.status === "complete").length;
  const attention = [
    ...input.rooms
      .filter((room) => room.status !== "complete")
      .map((room) => ({
        id: room.id,
        entityType: "room" as const,
        title: room.name || "Untitled room",
        description: `Needs ${room.missingFields.join(", ")}.`,
        roomId: room.id,
        status: room.status,
      })),
    ...stories
      .filter((story) => story.status !== "complete")
      .map((story) => ({
        id: story.id,
        entityType: "story" as const,
        title: story.title || "Untitled story",
        description: `Needs ${story.missingFields.join(", ")}.`,
        roomId: story.room_id,
        status: story.status,
      })),
    ...input.objects
      .filter((object) => object.status !== "complete")
      .map((object) => ({
        id: object.id,
        entityType: "artifact" as const,
        title: object.title || "Untitled artifact",
        description: `Needs ${object.missingFields.join(", ")}.`,
        roomId: object.room_id ?? undefined,
        status: object.status,
      })),
  ].slice(0, 8);

  return {
    rooms: {
      complete: roomsComplete,
      total: input.rooms.length,
    },
    stories: {
      complete: storiesComplete,
      total: stories.length,
    },
    artifacts: {
      complete: artifactsComplete,
      total: input.objects.length,
    },
    tours: {
      complete: toursComplete,
      total: input.tours.length,
    },
    outputsReady:
      input.rooms.length > 0 &&
      stories.length > 0 &&
      input.objects.length > 0 &&
      roomsComplete === input.rooms.length,
    attention,
  };
}

export function listHouses() {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM houses ORDER BY datetime(created_at) DESC")
    .all() as QueryRow[];

  return rows.map(mapHouse);
}

export function getHouse(houseId: string) {
  const db = getDb();
  const row = db.prepare("SELECT * FROM houses WHERE id = ?").get(houseId) as
    | QueryRow
    | undefined;

  return row ? mapHouse(row) : null;
}

export function deleteHouse(houseId: string) {
  const db = getDb();
  const house = getHouse(houseId);

  if (!house) {
    return null;
  }

  const roomIds = (
    db.prepare("SELECT id FROM rooms WHERE house_id = ?").all(houseId) as Array<{ id: string }>
  ).map((row) => row.id);
  const storyIds =
    roomIds.length > 0
      ? (
          db
            .prepare(
              `SELECT id FROM stories WHERE room_id IN (${roomIds.map(() => "?").join(", ")})`,
            )
            .all(...roomIds) as Array<{ id: string }>
        ).map((row) => row.id)
      : [];
  const tourIds = (
    db.prepare("SELECT id FROM tours WHERE house_id = ?").all(houseId) as Array<{ id: string }>
  ).map((row) => row.id);
  const objectIds = (
    db
      .prepare(
        `SELECT DISTINCT objects.id
         FROM objects
         LEFT JOIN room_objects ON room_objects.object_id = objects.id
         WHERE objects.house_id = ? OR room_objects.room_id IN (${roomIds.length > 0 ? roomIds.map(() => "?").join(", ") : "NULL"})`,
      )
      .all(houseId, ...roomIds) as Array<{ id: string }>
  ).map((row) => row.id);

  const transaction = db.transaction(() => {
    if (storyIds.length > 0) {
      db.prepare(`DELETE FROM story_objects WHERE story_id IN (${storyIds.map(() => "?").join(", ")})`).run(
        ...storyIds,
      );
    }

    if (objectIds.length > 0) {
      db.prepare(`DELETE FROM story_objects WHERE object_id IN (${objectIds.map(() => "?").join(", ")})`).run(
        ...objectIds,
      );
      db.prepare(`DELETE FROM room_objects WHERE object_id IN (${objectIds.map(() => "?").join(", ")})`).run(
        ...objectIds,
      );
      db.prepare(`DELETE FROM objects WHERE id IN (${objectIds.map(() => "?").join(", ")})`).run(
        ...objectIds,
      );
    }

    if (tourIds.length > 0) {
      db.prepare(`DELETE FROM tour_rooms WHERE tour_id IN (${tourIds.map(() => "?").join(", ")})`).run(
        ...tourIds,
      );
    }

    db.prepare("DELETE FROM tours WHERE house_id = ?").run(houseId);

    if (storyIds.length > 0) {
      db.prepare(`DELETE FROM stories WHERE id IN (${storyIds.map(() => "?").join(", ")})`).run(
        ...storyIds,
      );
    }

    db.prepare("DELETE FROM rooms WHERE house_id = ?").run(houseId);
    db.prepare("DELETE FROM houses WHERE id = ?").run(houseId);
  });

  transaction();
  return listHouses();
}

export function createHouse(payload: CreateHousePayload) {
  const db = getDb();
  const houseId = randomUUID();
  const tourId = randomUUID();
  const roomIds: string[] = [];

  const transaction = db.transaction(() => {
    db.prepare(
      "INSERT INTO houses (id, name, location, created_at, source_type, source_id, source_url, source_payload) VALUES (@id, @name, @location, @created_at, @source_type, @source_id, @source_url, @source_payload)",
    ).run({
      id: houseId,
      name: payload.name.trim(),
      location: payload.location.trim(),
      created_at: new Date().toISOString(),
      source_type: payload.sourceType ?? null,
      source_id: payload.sourceId ?? null,
      source_url: payload.sourceUrl ?? null,
      source_payload: payload.sourcePayload ? JSON.stringify(payload.sourcePayload) : null,
    });

    payload.roomNames.forEach((roomName, index) => {
      const roomId = randomUUID();
      roomIds.push(roomId);
      db.prepare(
        `INSERT INTO rooms (id, house_id, name, order_index, description, room_type, room_meta)
         VALUES (@id, @house_id, @name, @order_index, @description, @room_type, @room_meta)`,
      ).run({
        id: roomId,
        house_id: houseId,
        name: roomName.trim(),
        order_index: index,
        description: "",
        room_type: "",
        room_meta: JSON.stringify(EMPTY_ROOM_META),
      });
    });

    db.prepare("INSERT INTO tours (id, house_id, name) VALUES (@id, @house_id, @name)").run({
      id: tourId,
      house_id: houseId,
      name: "Main Tour",
    });

    roomIds.forEach((roomId, index) => {
      db.prepare(
        "INSERT INTO tour_rooms (id, tour_id, room_id, order_index) VALUES (@id, @tour_id, @room_id, @order_index)",
      ).run({
        id: randomUUID(),
        tour_id: tourId,
        room_id: roomId,
        order_index: index,
      });
    });
  });

  transaction();

  return getHouse(houseId);
}

export function listRoomsByHouse(houseId: string) {
  return getHouseBundle(houseId)?.rooms ?? [];
}

export function createRoom(payload: CreateRoomPayload) {
  const db = getDb();
  const roomId = randomUUID();
  const nextIndex =
    payload.orderIndex ??
    ((db
      .prepare("SELECT COALESCE(MAX(order_index), -1) as maxIndex FROM rooms WHERE house_id = ?")
      .get(payload.houseId) as { maxIndex: number }).maxIndex + 1);

  db.prepare(
    `INSERT INTO rooms (id, house_id, name, order_index, description, room_type, room_meta)
     VALUES (@id, @house_id, @name, @order_index, @description, @room_type, @room_meta)`,
  ).run({
    id: roomId,
    house_id: payload.houseId,
    name: payload.name.trim(),
    order_index: nextIndex,
    description: cleanString(payload.description),
    room_type: cleanString(payload.roomType),
    room_meta: JSON.stringify(normalizeRoomMeta(payload.roomMeta)),
  });

  return listRoomsByHouse(payload.houseId);
}

export function updateRoom(roomId: string, payload: UpdateRoomPayload) {
  const db = getDb();
  const existing = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId) as
    | QueryRow
    | undefined;

  if (!existing) {
    return null;
  }

  const currentMeta = parseRoomMeta(existing.room_meta);
  const nextMeta = normalizeRoomMeta({
    ...currentMeta,
    ...(payload.room_meta ?? {}),
  });

  db.prepare(
    `UPDATE rooms
     SET name = @name,
         order_index = @order_index,
         description = @description,
         room_type = @room_type,
         room_meta = @room_meta
     WHERE id = @id`,
  ).run({
    id: roomId,
    name: payload.name ?? String(existing.name ?? ""),
    order_index: payload.order_index ?? Number(existing.order_index ?? 0),
    description: payload.description ?? String(existing.description ?? ""),
    room_type: payload.room_type ?? String(existing.room_type ?? ""),
    room_meta: JSON.stringify(nextMeta),
  });

  const houseId = String(existing.house_id ?? "");
  return listRoomsByHouse(houseId).find((room) => room.id === roomId) ?? null;
}

export function listStoriesByRoom(roomId: string) {
  const houseId = getHouseIdForRoom(roomId);

  if (!houseId) {
    return [];
  }

  return getHouseBundle(houseId)?.rooms.find((room) => room.id === roomId)?.stories ?? [];
}

export function createStory(payload: CreateStoryPayload) {
  const db = getDb();
  const storyId = randomUUID();

  const transaction = db.transaction(() => {
    db.prepare(
      "INSERT INTO stories (id, room_id, title, narrative, prompt_data) VALUES (@id, @room_id, @title, @narrative, @prompt_data)",
    ).run({
      id: storyId,
      room_id: payload.roomId,
      title: cleanString(payload.title) || "Untitled Story",
      narrative: cleanString(payload.narrative),
      prompt_data: JSON.stringify(payload.promptData ?? {}),
    });

    if (payload.objectIds) {
      syncStoryObjects(db, storyId, payload.roomId, payload.objectIds);
    }
  });

  transaction();
  return listStoriesByRoom(payload.roomId);
}

export function updateStory(storyId: string, payload: UpdateStoryPayload) {
  const db = getDb();
  const existing = db.prepare("SELECT * FROM stories WHERE id = ?").get(storyId) as
    | QueryRow
    | undefined;

  if (!existing) {
    return null;
  }

  const transaction = db.transaction(() => {
    db.prepare(
      "UPDATE stories SET title = @title, narrative = @narrative, prompt_data = @prompt_data WHERE id = @id",
    ).run({
      id: storyId,
      title: payload.title ?? String(existing.title ?? ""),
      narrative: payload.narrative ?? String(existing.narrative ?? ""),
      prompt_data: JSON.stringify(payload.promptData ?? parsePromptData(existing.prompt_data)),
    });

    if (payload.objectIds) {
      syncStoryObjects(db, storyId, String(existing.room_id), payload.objectIds);
    }
  });

  transaction();
  return listStoriesByRoom(String(existing.room_id)).find((story) => story.id === storyId) ?? null;
}

export function listObjects(houseId?: string) {
  if (houseId) {
    return listObjectsByHouse(houseId);
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT objects.*, room_objects.room_id, rooms.name as room_name
       FROM objects
       LEFT JOIN room_objects ON room_objects.object_id = objects.id
       LEFT JOIN rooms ON rooms.id = room_objects.room_id
       ORDER BY objects.title ASC`,
    )
    .all() as QueryRow[];

  return rows.map((row) => {
    const roomId = cleanString(row.room_id) || null;
    const missingFields = buildObjectMissingFields({
      title: String(row.title ?? ""),
      description: String(row.description ?? ""),
      image_url: String(row.image_url ?? ""),
      room_id: roomId,
    });

    return {
      id: String(row.id),
      title: String(row.title ?? ""),
      description: String(row.description ?? ""),
      image_url: String(row.image_url ?? ""),
      house_id: cleanString(row.house_id) || null,
      room_id: roomId,
      room_name: String(row.room_name ?? ""),
      story_ids: [],
      linked_story_count: 0,
      status: getCompletionStatus(missingFields),
      missingFields,
    } satisfies MuseumObject;
  });
}

export function listObjectsByHouse(houseId: string) {
  return getHouseBundle(houseId)?.objects ?? [];
}

export function createObject(payload: CreateObjectPayload) {
  const db = getDb();
  const objectId = randomUUID();

  const transaction = db.transaction(() => {
    ensureRoomBelongsToHouse(db, payload.roomId, payload.houseId);

    db.prepare(
      "INSERT INTO objects (id, house_id, title, description, image_url) VALUES (@id, @house_id, @title, @description, @image_url)",
    ).run({
      id: objectId,
      house_id: payload.houseId,
      title: payload.title.trim(),
      description: payload.description.trim(),
      image_url: payload.imageUrl,
    });

    syncObjectLinks(db, objectId, payload.roomId, payload.storyIds ?? []);
  });

  transaction();

  return listObjectsByHouse(payload.houseId).find((object) => object.id === objectId) ?? null;
}

export function updateObject(objectId: string, payload: UpdateObjectPayload) {
  const db = getDb();
  const existing = db.prepare("SELECT * FROM objects WHERE id = ?").get(objectId) as
    | QueryRow
    | undefined;

  if (!existing) {
    return null;
  }

  const currentRoomId = (
    db.prepare("SELECT room_id FROM room_objects WHERE object_id = ?").get(objectId) as
      | { room_id?: string }
      | undefined
  )?.room_id;
  const nextRoomId = payload.roomId ?? currentRoomId;

  if (!nextRoomId) {
    throw new ValidationError("Artifacts must stay linked to a room.");
  }

  const transaction = db.transaction(() => {
    db.prepare(
      "UPDATE objects SET title = @title, description = @description WHERE id = @id",
    ).run({
      id: objectId,
      title: payload.title ?? String(existing.title ?? ""),
      description: payload.description ?? String(existing.description ?? ""),
    });

    if (payload.roomId || payload.storyIds) {
      const currentStoryIds = (
        db.prepare("SELECT story_id FROM story_objects WHERE object_id = ?").all(objectId) as Array<{
          story_id: string;
        }>
      ).map((row) => row.story_id);

      syncObjectLinks(db, objectId, nextRoomId, payload.storyIds ?? currentStoryIds);
    }
  });

  transaction();
  const nextHouseId = getRoomRecord(nextRoomId)?.house_id ?? String(existing.house_id ?? "");
  return listObjectsByHouse(nextHouseId).find((object) => object.id === objectId) ?? null;
}

export function listToursByHouse(houseId: string) {
  return getHouseBundle(houseId)?.tours ?? [];
}

export function createTour(payload: CreateTourPayload) {
  const db = getDb();
  const tourId = randomUUID();
  const roomIds = payload.roomIds?.length
    ? payload.roomIds
    : listRoomsByHouse(payload.houseId).map((room) => room.id);

  const transaction = db.transaction(() => {
    db.prepare("INSERT INTO tours (id, house_id, name) VALUES (@id, @house_id, @name)").run({
      id: tourId,
      house_id: payload.houseId,
      name: payload.name.trim(),
    });

    roomIds.forEach((roomId, index) => {
      db.prepare(
        "INSERT INTO tour_rooms (id, tour_id, room_id, order_index) VALUES (@id, @tour_id, @room_id, @order_index)",
      ).run({
        id: randomUUID(),
        tour_id: tourId,
        room_id: roomId,
        order_index: index,
      });
    });
  });

  transaction();
  return listToursByHouse(payload.houseId);
}

export function updateTour(tourId: string, payload: { name?: string; roomIds?: string[] }) {
  const db = getDb();
  const existing = db.prepare("SELECT * FROM tours WHERE id = ?").get(tourId) as
    | QueryRow
    | undefined;

  if (!existing) {
    return null;
  }

  const transaction = db.transaction(() => {
    db.prepare("UPDATE tours SET name = @name WHERE id = @id").run({
      id: tourId,
      name: payload.name ?? String(existing.name ?? ""),
    });

    if (payload.roomIds) {
      db.prepare("DELETE FROM tour_rooms WHERE tour_id = ?").run(tourId);
      payload.roomIds.forEach((roomId, index) => {
        db.prepare(
          "INSERT INTO tour_rooms (id, tour_id, room_id, order_index) VALUES (@id, @tour_id, @room_id, @order_index)",
        ).run({
          id: randomUUID(),
          tour_id: tourId,
          room_id: roomId,
          order_index: index,
        });
      });
    }
  });

  transaction();
  return {
    tour: listToursByHouse(String(existing.house_id)).find((tour) => tour.id === tourId) ?? null,
    houseId: String(existing.house_id),
  };
}

export function getHouseBundle(houseId: string) {
  return assembleHouseBundle(houseId);
}

export function getRoomPageData(houseId: string, roomId: string) {
  const bundle = getHouseBundle(houseId);

  if (!bundle) {
    return null;
  }

  const room = bundle.rooms.find((entry) => entry.id === roomId);

  if (!room) {
    return null;
  }

  const featuredArtifacts = room.room_meta.featuredArtifacts
    .map((artifactId) => room.objects.find((object) => object.id === artifactId))
    .filter((object): object is MuseumObject => Boolean(object));
  const remainingRoomArtifacts = room.objects.filter(
    (object) => !featuredArtifacts.some((featured) => featured.id === object.id),
  );
  const roomArtifacts = [...featuredArtifacts, ...remainingRoomArtifacts].filter(
    (object, index, all) => all.findIndex((entry) => entry.id === object.id) === index,
  );

  return {
    house: bundle.house,
    room: {
      ...room,
      featuredArtifacts,
      roomArtifacts,
    },
    tours: bundle.tours.filter((tour) => tour.rooms.some((tourRoom) => tourRoom.id === roomId)),
  };
}

export function getRoomUrlPath(roomId: string) {
  const db = getDb();
  const row = db
    .prepare("SELECT house_id FROM rooms WHERE id = ?")
    .get(roomId) as { house_id?: string } | undefined;

  if (!row?.house_id) {
    return null;
  }

  return `/house/${row.house_id}/room/${roomId}`;
}

export function setRoomHeroImage(roomId: string, imageUrl: string) {
  const room = getRoomRecord(roomId);

  if (!room) {
    return null;
  }

  return updateRoom(roomId, {
    room_meta: {
      ...room.room_meta,
      heroImageUrl: imageUrl,
    },
  });
}

export function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError;
}
