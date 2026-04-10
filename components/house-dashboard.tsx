"use client";

import { FormEvent, useMemo, useState } from "react";
import { ArtifactLibrary } from "@/components/artifact-library";
import { HouseImportSearch } from "@/components/house-import-search";
import { PDFExportButtons } from "@/components/pdf-export-buttons";
import { QRCodeDisplay } from "@/components/qr-code-display";
import { RoomEditor } from "@/components/room-editor";
import { RoomList } from "@/components/room-list";
import { StatusBadge } from "@/components/status-badge";
import { StoryEditor } from "@/components/story-editor";
import { TourBuilder } from "@/components/tour-builder";
import { House, HouseBundle, ImportedHouseDetail, Room, RoomMeta } from "@/lib/types";

type DashboardTab = "overview" | "rooms" | "stories" | "artifacts" | "tours" | "outputs";

type HouseDashboardProps = {
  houses: House[];
  selectedHouseId: string | null;
  bundle: HouseBundle | null;
  selectedRoomId: string | null;
  loading: boolean;
  saving: boolean;
  onSelectHouse: (houseId: string) => Promise<void>;
  onDeleteHouse: (houseId: string) => Promise<void>;
  onSelectRoom: (roomId: string) => void;
  onCreateHouse: (payload: {
    name: string;
    location: string;
    roomNames: string[];
    sourceType?: "manual" | "habs" | "nema";
    sourceId?: string;
    sourceUrl?: string;
    sourcePayload?: ImportedHouseDetail | null;
  }) => Promise<void>;
  onAddRoom: (roomName: string) => Promise<void>;
  onReorderRooms: (roomIds: string[]) => Promise<void>;
  onSaveRoom: (
    roomId: string,
    payload: Partial<Pick<Room, "name" | "description" | "order_index" | "room_type">> & {
      room_meta?: Partial<RoomMeta>;
    },
  ) => Promise<void>;
  onUploadRoomImage: (roomId: string, file: File) => Promise<void>;
  onCreateStory: (roomId: string) => Promise<void>;
  onSaveStory: (
    storyId: string,
    roomId: string,
    payload: {
      title?: string;
      narrative?: string;
      promptData?: Record<string, string>;
      objectIds?: string[];
    },
  ) => Promise<void>;
  onCreateArtifact: (formData: FormData) => Promise<void>;
  onSaveArtifact: (
    artifactId: string,
    payload: {
      title?: string;
      description?: string;
      roomId?: string;
      storyIds?: string[];
    },
  ) => Promise<void>;
  onCreateTour: (payload: { name: string; roomIds: string[] }) => Promise<void>;
  onSaveTour: (tourId: string, payload: { name?: string; roomIds?: string[] }) => Promise<void>;
};

function ProgressCard({
  label,
  complete,
  total,
}: {
  label: string;
  complete: number;
  total: number;
}) {
  return (
    <div className="rounded-[24px] border border-[color:var(--line)] bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-[color:var(--ink)]">
        {complete}/{total}
      </p>
    </div>
  );
}

function CreateHouseCard({
  onCreateHouse,
}: {
  onCreateHouse: HouseDashboardProps["onCreateHouse"];
}) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [roomNames, setRoomNames] = useState("Parlor\nKitchen");
  const [selectedImport, setSelectedImport] = useState<ImportedHouseDetail | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!name.trim()) {
      return;
    }

    await onCreateHouse({
      name: name.trim(),
      location: location.trim(),
      roomNames: roomNames
        .split("\n")
        .map((entry) => entry.trim())
        .filter(Boolean),
      sourceType: selectedImport?.sourceType,
      sourceId: selectedImport?.sourceId,
      sourceUrl: selectedImport?.detailUrl,
      sourcePayload: selectedImport,
    });

    setName("");
    setLocation("");
    setRoomNames("Parlor\nKitchen");
    setSelectedImport(null);
  };

  return (
    <div className="space-y-4">
      <HouseImportSearch
        selectedImport={selectedImport}
        onSelectImport={(detail) => {
          setSelectedImport(detail);
          setName(detail.displayName);
          setLocation(detail.location);
        }}
      />

      <form className="rounded-[28px] border border-[color:var(--line)] bg-white p-5" onSubmit={handleSubmit}>
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">Create house</p>
        {selectedImport ? (
          <div className="mt-4 rounded-2xl border border-[color:var(--line)] bg-[color:var(--paper)] px-4 py-3 text-sm text-[color:var(--muted)]">
            Prefilled from HABS. Curator edits below remain authoritative.
          </div>
        ) : null}
        <div className="mt-4 space-y-3">
          <input
            className="w-full rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="New house name"
          />
          <input
            className="w-full rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Location"
          />
          <textarea
            className="min-h-28 w-full rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
            value={roomNames}
            onChange={(event) => setRoomNames(event.target.value)}
            placeholder={"One room per line\nParlor\nKitchen"}
          />
          <button
            type="submit"
            className="rounded-full bg-[color:var(--ink)] px-5 py-3 text-sm font-semibold text-[color:var(--paper)]"
            disabled={!name.trim()}
          >
            Add house
          </button>
        </div>
      </form>
    </div>
  );
}

export function HouseDashboard({
  houses,
  selectedHouseId,
  bundle,
  selectedRoomId,
  loading,
  saving,
  onSelectHouse,
  onDeleteHouse,
  onSelectRoom,
  onCreateHouse,
  onAddRoom,
  onReorderRooms,
  onSaveRoom,
  onUploadRoomImage,
  onCreateStory,
  onSaveStory,
  onCreateArtifact,
  onSaveArtifact,
  onCreateTour,
  onSaveTour,
}: HouseDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [roomSearch, setRoomSearch] = useState("");
  const [selectedStoryId, setSelectedStoryId] = useState<string | null>(null);
  const house = bundle?.house ?? null;
  const rooms = bundle?.rooms ?? [];
  const selectedRoom = rooms.find((room) => room.id === selectedRoomId) ?? rooms[0] ?? null;
  const resolvedSelectedStoryId = selectedRoom?.stories.some((story) => story.id === selectedStoryId)
    ? selectedStoryId
    : selectedRoom?.stories[0]?.id ?? null;
  const roomEditorKey = selectedRoom
    ? JSON.stringify({
        id: selectedRoom.id,
        name: selectedRoom.name,
        description: selectedRoom.description,
        room_type: selectedRoom.room_type,
        room_meta: selectedRoom.room_meta,
        objects: selectedRoom.objects.map((object) => ({
          id: object.id,
          image_url: object.image_url,
          title: object.title,
        })),
      })
    : "no-room";

  const completionText = useMemo(() => {
    if (!bundle) {
      return "No house selected";
    }

    const total =
      bundle.progress.rooms.total + bundle.progress.stories.total + bundle.progress.artifacts.total;
    const complete =
      bundle.progress.rooms.complete +
      bundle.progress.stories.complete +
      bundle.progress.artifacts.complete;

    return `${complete}/${total} complete`;
  }, [bundle]);

  if (!house || !bundle) {
    return (
      <section className="rounded-[32px] border border-dashed border-[color:var(--line)] bg-[color:var(--card)] p-10 text-center">
        <h2 className="text-2xl font-semibold text-[color:var(--ink)]">Create or choose a house to begin</h2>
        <p className="mt-3 text-sm leading-6 text-[color:var(--muted)]">
          The editorial workspace will appear here once a house is ready for editing.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-[36px] border border-[color:var(--line)] bg-[linear-gradient(180deg,rgba(255,252,247,0.98),rgba(247,239,227,0.98))] p-5 shadow-[0_40px_120px_rgba(85,53,30,0.12)]">
      <div className="rounded-[28px] border border-[color:var(--line)] bg-[linear-gradient(135deg,rgba(111,46,42,0.98),rgba(34,59,52,0.98))] p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-white/70">Curator Studio</p>
              <h2 className="mt-2 text-3xl font-semibold">{house.name}</h2>
            </div>
            <label className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm">
              <span className="mr-2 text-white/70">House</span>
              <select
                className="bg-transparent text-white outline-none"
                value={selectedHouseId ?? ""}
                onChange={(event) => void onSelectHouse(event.target.value)}
              >
                {houses.map((entry) => (
                  <option key={entry.id} value={entry.id} className="text-black">
                    {entry.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold">
              {completionText}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("outputs")}
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[color:var(--accent)]"
            >
              Open outputs
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete ${house.name}? This removes its rooms, stories, artifacts, and tours.`)) {
                  void onDeleteHouse(house.id);
                }
              }}
              className="rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white"
            >
              Delete house
            </button>
            <div className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm text-white/80">
              {loading ? "Loading" : saving ? "Saving" : "Saved"}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {([
            ["overview", "Overview"],
            ["rooms", "Rooms"],
            ["stories", "Stories"],
            ["artifacts", "Artifacts"],
            ["tours", "Tours"],
            ["outputs", "Outputs"],
          ] as Array<[DashboardTab, string]>).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setActiveTab(value)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                activeTab === value
                  ? "bg-white text-[color:var(--accent)]"
                  : "border border-white/20 bg-white/10 text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {activeTab === "overview" ? (
          <div className="grid gap-6 xl:grid-cols-[1.2fr,0.8fr]">
            <section className="rounded-[30px] border border-[color:var(--line)] bg-[color:var(--card)] p-6">
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">Overview</p>
              <h3 className="mt-2 text-3xl font-semibold text-[color:var(--ink)]">What still needs attention</h3>
              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <ProgressCard label="Rooms" complete={bundle.progress.rooms.complete} total={bundle.progress.rooms.total} />
                <ProgressCard label="Stories" complete={bundle.progress.stories.complete} total={bundle.progress.stories.total} />
                <ProgressCard label="Artifacts" complete={bundle.progress.artifacts.complete} total={bundle.progress.artifacts.total} />
                <ProgressCard label="Tours" complete={bundle.progress.tours.complete} total={bundle.progress.tours.total} />
              </div>

              <div className="mt-6 grid gap-4 xl:grid-cols-2">
                <div className="rounded-[26px] border border-[color:var(--line)] bg-white p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-base font-semibold text-[color:var(--ink)]">Readiness</p>
                    <StatusBadge status={bundle.progress.outputsReady ? "complete" : "in_progress"} />
                  </div>
                  <p className="mt-3 text-sm leading-6 text-[color:var(--muted)]">
                    Outputs are always available. Current readiness is advisory and reflects room, story, and artifact completeness.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("outputs")}
                    className="mt-4 rounded-full bg-[color:var(--ink)] px-4 py-2 text-sm font-semibold text-[color:var(--paper)]"
                  >
                    Review outputs
                  </button>
                </div>

                <div className="rounded-[26px] border border-[color:var(--line)] bg-white p-5">
                  <p className="text-base font-semibold text-[color:var(--ink)]">Next actions</p>
                  <div className="mt-3 space-y-3">
                    {bundle.progress.attention.length === 0 ? (
                      <p className="text-sm text-[color:var(--muted)]">Everything tracked in this MVP is currently complete.</p>
                    ) : (
                      bundle.progress.attention.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (item.roomId) {
                              onSelectRoom(item.roomId);
                            }
                            setActiveTab(item.entityType === "artifact" ? "artifacts" : item.entityType === "story" ? "stories" : "rooms");
                          }}
                          className="w-full rounded-2xl border border-[color:var(--line)] px-4 py-3 text-left transition hover:border-[color:var(--accent)]"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-[color:var(--ink)]">{item.title}</p>
                              <p className="mt-1 text-sm text-[color:var(--muted)]">{item.description}</p>
                            </div>
                            <StatusBadge status={item.status} />
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </section>

            <CreateHouseCard onCreateHouse={onCreateHouse} />
          </div>
        ) : null}

        {activeTab === "rooms" || activeTab === "stories" || activeTab === "artifacts" ? (
          <div className="grid gap-6 xl:grid-cols-[320px,1fr]">
            <RoomList
              rooms={rooms}
              selectedRoomId={selectedRoom?.id ?? null}
              searchValue={roomSearch}
              onSearchChange={setRoomSearch}
              onSelectRoom={onSelectRoom}
              onReorderRooms={activeTab === "rooms" ? onReorderRooms : undefined}
              onAddRoom={activeTab === "rooms" ? onAddRoom : undefined}
              showAddRoom={activeTab === "rooms"}
            />

            {activeTab === "rooms" ? (
              <RoomEditor
                key={roomEditorKey}
                room={selectedRoom}
                onSaveRoom={onSaveRoom}
                onUploadRoomImage={onUploadRoomImage}
              />
            ) : null}

            {activeTab === "stories" ? (
              <StoryEditor
                room={selectedRoom}
                selectedStoryId={resolvedSelectedStoryId}
                onSelectStory={setSelectedStoryId}
                onCreateStory={onCreateStory}
                onSaveStory={onSaveStory}
                onOpenArtifacts={() => setActiveTab("artifacts")}
              />
            ) : null}

            {activeTab === "artifacts" ? (
              <ArtifactLibrary
                houseId={house.id}
                rooms={rooms}
                selectedRoomId={selectedRoom?.id ?? null}
                artifacts={bundle.objects}
                onCreateArtifact={onCreateArtifact}
                onSaveArtifact={onSaveArtifact}
              />
            ) : null}
          </div>
        ) : null}

        {activeTab === "tours" ? (
          <TourBuilder
            rooms={rooms}
            tours={bundle.tours}
            onCreateTour={onCreateTour}
            onSaveTour={onSaveTour}
          />
        ) : null}

        {activeTab === "outputs" ? (
          <div className="space-y-6">
            <section className="rounded-[30px] border border-[color:var(--line)] bg-[color:var(--card)] p-6">
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">Outputs</p>
              <h3 className="mt-2 text-3xl font-semibold text-[color:var(--ink)]">Preview exports and public routes</h3>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                <div className="rounded-[24px] border border-[color:var(--line)] bg-white p-4">
                  <p className="text-sm font-semibold text-[color:var(--ink)]">QR routes</p>
                  <p className="mt-2 text-sm text-[color:var(--muted)]">{rooms.length} public room pages stay on their existing URLs.</p>
                </div>
                <div className="rounded-[24px] border border-[color:var(--line)] bg-white p-4">
                  <p className="text-sm font-semibold text-[color:var(--ink)]">Docent guide</p>
                  <p className="mt-2 text-sm text-[color:var(--muted)]">Includes room notes, docent tips, visitor highlights, and artifact summaries.</p>
                </div>
                <div className="rounded-[24px] border border-[color:var(--line)] bg-white p-4">
                  <p className="text-sm font-semibold text-[color:var(--ink)]">Labels</p>
                  <p className="mt-2 text-sm text-[color:var(--muted)]">Grouped by room from the house-scoped artifact library.</p>
                </div>
              </div>
            </section>

            <QRCodeDisplay houseId={house.id} rooms={rooms} />
            <PDFExportButtons houseId={house.id} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
