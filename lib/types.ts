export const PREDEFINED_ROOMS = [
  "Parlor",
  "Kitchen",
  "Bedchamber",
  "Keeping Room",
  "Study",
] as const;

export const ROOM_TYPE_SUGGESTIONS = [
  "Reception room",
  "Work room",
  "Private chamber",
  "Circulation space",
  "Service space",
] as const;

export const STORY_PROMPTS = [
  "What happened in this room?",
  "Who used this space?",
  "What should visitors notice?",
] as const;

export const EMPTY_ROOM_META = {
  periodLabel: "",
  heroImageUrl: "",
  visitorHighlights: [] as string[],
  accessibilityNotes: "",
  docentTips: "",
  featuredArtifacts: [] as string[],
};

export type CompletionStatus = "missing" | "in_progress" | "complete";

export type RoomMeta = {
  periodLabel: string;
  heroImageUrl: string;
  visitorHighlights: string[];
  accessibilityNotes: string;
  docentTips: string;
  featuredArtifacts: string[];
};

export type HouseSourceType = "manual" | "habs" | "nema";

export type ImportedHouseCandidate = {
  sourceType: Exclude<HouseSourceType, "manual">;
  sourceId: string;
  title: string;
  displayName: string;
  location: string;
  dateLabel: string;
  thumbnailUrl: string;
  detailUrl: string;
};

export type ImportedHouseDetail = ImportedHouseCandidate & {
  summary: string;
  alternateNames: string[];
  noteLines: string[];
  hasMeasuredDrawings: boolean;
  resources: Array<{
    label: string;
    url: string;
    kind: "record" | "gallery" | "data-pages" | "supplemental-pages" | "asset";
  }>;
};

export type House = {
  id: string;
  name: string;
  location: string;
  created_at: string;
  source_type?: HouseSourceType | null;
  source_id?: string | null;
  source_url?: string | null;
};

export type Room = {
  id: string;
  house_id: string;
  name: string;
  order_index: number;
  description: string;
  room_type: string;
  room_meta: RoomMeta;
  objects: MuseumObject[];
  status: CompletionStatus;
  missingFields: string[];
};

export type Story = {
  id: string;
  room_id: string;
  title: string;
  narrative: string;
  prompt_data: Record<string, string>;
  objects: MuseumObject[];
  answeredPromptCount: number;
  status: CompletionStatus;
  missingFields: string[];
};

export type MuseumObject = {
  id: string;
  title: string;
  description: string;
  image_url: string;
  house_id: string | null;
  room_id: string | null;
  room_name: string;
  story_ids: string[];
  linked_story_count: number;
  status: CompletionStatus;
  missingFields: string[];
};

export type Tour = {
  id: string;
  house_id: string;
  name: string;
  rooms: Room[];
  status: CompletionStatus;
};

export type ProgressMetric = {
  complete: number;
  total: number;
};

export type AttentionItem = {
  id: string;
  entityType: "room" | "story" | "artifact" | "tour";
  title: string;
  description: string;
  roomId?: string;
  status: CompletionStatus;
};

export type HouseProgressSummary = {
  rooms: ProgressMetric;
  stories: ProgressMetric;
  artifacts: ProgressMetric;
  tours: ProgressMetric;
  outputsReady: boolean;
  attention: AttentionItem[];
};

export type HouseBundle = {
  house: House;
  rooms: Array<
    Room & {
      stories: Story[];
    }
  >;
  objects: MuseumObject[];
  tours: Tour[];
  progress: HouseProgressSummary;
};

export type CreateHousePayload = {
  name: string;
  location: string;
  roomNames: string[];
  sourceType?: HouseSourceType;
  sourceId?: string;
  sourceUrl?: string;
  sourcePayload?: ImportedHouseDetail | null;
};

export type CreateStoryPayload = {
  roomId: string;
  title?: string;
  narrative?: string;
  promptData?: Record<string, string>;
  objectIds?: string[];
};

export type UpdateStoryPayload = {
  title?: string;
  narrative?: string;
  promptData?: Record<string, string>;
  objectIds?: string[];
};

export type CreateRoomPayload = {
  houseId: string;
  name: string;
  orderIndex?: number;
  description?: string;
  roomType?: string;
  roomMeta?: Partial<RoomMeta>;
};

export type UpdateRoomPayload = {
  name?: string;
  order_index?: number;
  description?: string;
  room_type?: string;
  room_meta?: Partial<RoomMeta>;
};

export type CreateObjectPayload = {
  title: string;
  description: string;
  imageUrl: string;
  houseId: string;
  roomId: string;
  storyIds?: string[];
};

export type UpdateObjectPayload = {
  title?: string;
  description?: string;
  roomId?: string;
  storyIds?: string[];
};

export type CreateTourPayload = {
  houseId: string;
  name: string;
  roomIds?: string[];
};
