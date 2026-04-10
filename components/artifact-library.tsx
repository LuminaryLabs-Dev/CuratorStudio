"use client";

import Image from "next/image";
import { FormEvent, useMemo, useState } from "react";
import { MuseumObject, Room, Story } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";

type ArtifactLibraryProps = {
  houseId: string;
  rooms: Array<Room & { stories: Story[] }>;
  selectedRoomId: string | null;
  artifacts: MuseumObject[];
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
};

type ArtifactFilter = "all" | "attached" | "unattached";

export function ArtifactLibrary({
  houseId,
  rooms,
  selectedRoomId,
  artifacts,
  onCreateArtifact,
  onSaveArtifact,
}: ArtifactLibraryProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ArtifactFilter>("all");
  const [selectedArtifactId, setSelectedArtifactId] = useState<string | null>(artifacts[0]?.id ?? null);
  const selectedRoom = rooms.find((room) => room.id === selectedRoomId) ?? rooms[0] ?? null;

  const filteredArtifacts = useMemo(() => {
    const search = query.trim().toLowerCase();

    return artifacts.filter((artifact) => {
      if (selectedRoomId && artifact.room_id !== selectedRoomId) {
        return false;
      }

      if (filter === "attached" && artifact.linked_story_count === 0) {
        return false;
      }

      if (filter === "unattached" && artifact.linked_story_count > 0) {
        return false;
      }

      if (!search) {
        return true;
      }

      return (
        artifact.title.toLowerCase().includes(search) ||
        artifact.description.toLowerCase().includes(search) ||
        artifact.room_name.toLowerCase().includes(search)
      );
    });
  }, [artifacts, filter, query, selectedRoomId]);

  const resolvedSelectedArtifactId = filteredArtifacts.some((artifact) => artifact.id === selectedArtifactId)
    ? selectedArtifactId
    : filteredArtifacts[0]?.id ?? null;
  const selectedArtifact =
    filteredArtifacts.find((artifact) => artifact.id === resolvedSelectedArtifactId) ?? filteredArtifacts[0] ?? null;

  return (
    <section className="space-y-6">
      <div className="rounded-[30px] border border-[color:var(--line)] bg-[color:var(--card)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">Artifacts</p>
            <h3 className="mt-2 text-2xl font-semibold text-[color:var(--ink)]">House artifact library</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {([
              ["all", "All"],
              ["attached", "Linked to stories"],
              ["unattached", "Room-only"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  filter === value
                    ? "bg-[color:var(--accent)] text-white"
                    : "border border-[color:var(--line)] bg-white text-[color:var(--ink)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-[360px,1fr]">
          <ArtifactCreateForm
            key={selectedRoom?.id ?? "no-room"}
            room={selectedRoom}
            houseId={houseId}
            onCreateArtifact={onCreateArtifact}
          />

          <div className="rounded-[26px] border border-[color:var(--line)] bg-white p-4">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Search artifacts</span>
              <input
                className="w-full rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by title, description, or room"
              />
            </label>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {filteredArtifacts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[color:var(--line)] px-4 py-5 text-sm text-[color:var(--muted)]">
                  No artifacts match the current room and filter.
                </div>
              ) : (
                filteredArtifacts.map((artifact) => (
                  <button
                    key={artifact.id}
                    type="button"
                    onClick={() => setSelectedArtifactId(artifact.id)}
                    className={`overflow-hidden rounded-[24px] border text-left transition ${
                      artifact.id === selectedArtifact?.id
                        ? "border-[color:var(--accent)]"
                        : "border-[color:var(--line)] hover:border-[color:var(--accent)]"
                    }`}
                  >
                    {artifact.image_url ? (
                      <div className="relative h-40 w-full bg-[color:var(--accent-soft)]">
                        <Image
                          src={artifact.image_url}
                          alt={artifact.title}
                          fill
                          className="object-cover"
                          sizes="(max-width: 1280px) 100vw, 320px"
                          unoptimized
                        />
                      </div>
                    ) : null}
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-base font-semibold text-[color:var(--ink)]">{artifact.title || "Untitled artifact"}</p>
                          <p className="mt-1 text-xs text-[color:var(--muted)]">
                            {artifact.room_name || "No room"} · {artifact.linked_story_count} story links
                          </p>
                        </div>
                        <StatusBadge status={artifact.status} />
                      </div>
                      <p className="mt-3 line-clamp-3 text-sm leading-6 text-[color:var(--muted)]">{artifact.description}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <ArtifactEditor
        key={selectedArtifact?.id ?? "no-artifact"}
        artifact={selectedArtifact}
        rooms={rooms}
        onSaveArtifact={onSaveArtifact}
      />
    </section>
  );
}

function ArtifactCreateForm({
  room,
  houseId,
  onCreateArtifact,
}: {
  room: (Room & { stories: Story[] }) | null;
  houseId: string;
  onCreateArtifact: ArtifactLibraryProps["onCreateArtifact"];
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [storyIds, setStoryIds] = useState<string[]>([]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!room || !file || !title.trim() || !description.trim()) {
      return;
    }

    const formData = new FormData();
    formData.set("title", title.trim());
    formData.set("description", description.trim());
    formData.set("image", file);
    formData.set("houseId", houseId);
    formData.set("roomId", room.id);
    storyIds.forEach((storyId) => formData.append("storyIds", storyId));

    await onCreateArtifact(formData);

    setTitle("");
    setDescription("");
    setFile(null);
    setStoryIds([]);
  };

  return (
    <form className="rounded-[26px] border border-[color:var(--line)] bg-white p-4" onSubmit={handleSubmit}>
      <p className="text-sm font-medium text-[color:var(--ink)]">Create artifact</p>
      <p className="mt-1 text-xs text-[color:var(--muted)]">
        {room ? `New artifacts will be linked to ${room.name}.` : "Choose a room from the rail first."}
      </p>

      <div className="mt-4 space-y-4">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Title</span>
          <input
            className="w-full rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Tea service"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Description</span>
          <textarea
            className="min-h-28 w-full rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Visitor-friendly label copy."
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Image</span>
          <input
            type="file"
            accept="image/*"
            className="w-full rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm text-[color:var(--ink)]"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </label>

        <div className="rounded-2xl border border-[color:var(--line)] p-4">
          <p className="text-sm font-medium text-[color:var(--ink)]">Optional story links</p>
          <div className="mt-3 grid gap-2">
            {room?.stories.length ? (
              room.stories.map((story) => {
                const checked = storyIds.includes(story.id);

                return (
                  <label key={story.id} className="flex items-start gap-3 rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-[color:var(--accent)]"
                      checked={checked}
                      onChange={() =>
                        setStoryIds((current) =>
                          checked
                            ? current.filter((entry) => entry !== story.id)
                            : [...current, story.id],
                        )
                      }
                    />
                    <span>{story.title || "Untitled story"}</span>
                  </label>
                );
              })
            ) : (
              <p className="text-sm text-[color:var(--muted)]">Add stories in this room to enable story links.</p>
            )}
          </div>
        </div>

        <button
          type="submit"
          className="rounded-full bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
          disabled={!room || !file || !title.trim() || !description.trim()}
        >
          Create artifact
        </button>
      </div>
    </form>
  );
}

function ArtifactEditor({
  artifact,
  rooms,
  onSaveArtifact,
}: {
  artifact: MuseumObject | null;
  rooms: Array<Room & { stories: Story[] }>;
  onSaveArtifact: ArtifactLibraryProps["onSaveArtifact"];
}) {
  const [title, setTitle] = useState(artifact?.title ?? "");
  const [description, setDescription] = useState(artifact?.description ?? "");
  const [roomId, setRoomId] = useState(artifact?.room_id ?? "");
  const [storyIds, setStoryIds] = useState<string[]>(artifact?.story_ids ?? []);

  const selectedRoom = rooms.find((room) => room.id === roomId) ?? null;

  if (!artifact) {
    return (
      <section className="rounded-[30px] border border-[color:var(--line)] bg-[color:var(--card)] p-8">
        <p className="text-sm text-[color:var(--muted)]">Select an artifact to edit it.</p>
      </section>
    );
  }

  return (
    <section className="rounded-[30px] border border-[color:var(--line)] bg-[color:var(--card)] p-6">
      <div className="grid gap-6 xl:grid-cols-[360px,1fr]">
        <div className="overflow-hidden rounded-[28px] border border-[color:var(--line)] bg-white">
          {artifact.image_url ? (
            <div className="relative h-72 w-full bg-[color:var(--accent-soft)]">
              <Image
                src={artifact.image_url}
                alt={artifact.title}
                fill
                className="object-cover"
                sizes="(max-width: 1280px) 100vw, 360px"
                unoptimized
              />
            </div>
          ) : null}
          <div className="p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-base font-semibold text-[color:var(--ink)]">{artifact.title || "Untitled artifact"}</p>
              <StatusBadge status={artifact.status} />
            </div>
            <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">{artifact.description}</p>
          </div>
        </div>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void onSaveArtifact(artifact.id, {
              title: title.trim(),
              description: description.trim(),
              roomId,
              storyIds,
            });
          }}
        >
          {artifact.missingFields.length > 0 ? (
            <div className="rounded-2xl border border-[#e2c7bc] bg-[#fff5f1] px-4 py-3 text-sm text-[#8a3d30]">
              Still needed: {artifact.missingFields.join(", ")}.
            </div>
          ) : null}

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Artifact title</span>
            <input
              className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Description</span>
            <textarea
              className="min-h-28 w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Primary room</span>
            <select
              className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none"
              value={roomId}
              onChange={(event) => {
                setRoomId(event.target.value);
                setStoryIds([]);
              }}
            >
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </select>
          </label>

          <div className="rounded-2xl border border-[color:var(--line)] bg-white p-4">
            <p className="text-sm font-medium text-[color:var(--ink)]">Story links in this room</p>
            <div className="mt-3 grid gap-2">
              {selectedRoom?.stories.length ? (
                selectedRoom.stories.map((story) => {
                  const checked = storyIds.includes(story.id);

                  return (
                    <label key={story.id} className="flex items-start gap-3 rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 accent-[color:var(--accent)]"
                        checked={checked}
                        onChange={() =>
                          setStoryIds((current) =>
                            checked
                              ? current.filter((entry) => entry !== story.id)
                              : [...current, story.id],
                          )
                        }
                      />
                      <span>{story.title || "Untitled story"}</span>
                    </label>
                  );
                })
              ) : (
                <p className="text-sm text-[color:var(--muted)]">This room does not have stories yet.</p>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="rounded-full bg-[color:var(--ink)] px-5 py-3 text-sm font-semibold text-[color:var(--paper)]"
          >
            Save artifact
          </button>
        </form>
      </div>
    </section>
  );
}
