"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ROOM_TYPE_SUGGESTIONS, Room } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";

type RoomEditorProps = {
  room: (Room & { stories: Array<{ id: string; title: string }>; objects: Room["objects"] }) | null;
  onSaveRoom: (
    roomId: string,
    payload: Partial<Pick<Room, "name" | "description" | "room_type">> & {
      room_meta?: Partial<Room["room_meta"]>;
    },
  ) => Promise<void>;
  onUploadRoomImage: (roomId: string, file: File) => Promise<void>;
};

function joinLines(lines: string[]) {
  return lines.join("\n");
}

function splitLines(value: string) {
  return value
    .split("\n")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

type RoomDraft = {
  name: string;
  description: string;
  roomType: string;
  periodLabel: string;
  heroImageUrl: string;
  accessibilityNotes: string;
  docentTips: string;
  visitorHighlights: string;
  featuredArtifacts: string[];
};

function buildDraft(room: Room | null): RoomDraft {
  return {
    name: room?.name ?? "",
    description: room?.description ?? "",
    roomType: room?.room_type ?? "",
    periodLabel: room?.room_meta.periodLabel ?? "",
    heroImageUrl: room?.room_meta.heroImageUrl ?? "",
    accessibilityNotes: room?.room_meta.accessibilityNotes ?? "",
    docentTips: room?.room_meta.docentTips ?? "",
    visitorHighlights: joinLines(room?.room_meta.visitorHighlights ?? []),
    featuredArtifacts: room?.room_meta.featuredArtifacts ?? [],
  };
}

function serializeDraft(draft: RoomDraft) {
  return JSON.stringify({
    ...draft,
    featuredArtifacts: [...draft.featuredArtifacts].sort(),
  });
}

export function RoomEditor({ room, onSaveRoom, onUploadRoomImage }: RoomEditorProps) {
  const [draft, setDraft] = useState<RoomDraft>(buildDraft(room));
  const [saveLabel, setSaveLabel] = useState("Saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const latestDraftRef = useRef(draft);
  const lastSavedRef = useRef(serializeDraft(buildDraft(room)));

  useEffect(() => {
    latestDraftRef.current = draft;
  }, [draft]);

  const saveDraft = useEffectEvent(async (nextDraft: RoomDraft) => {
    if (!room) {
      return;
    }

    try {
      setSaveError(null);
      await onSaveRoom(room.id, {
        name: nextDraft.name.trim(),
        description: nextDraft.description.trim(),
        room_type: nextDraft.roomType.trim(),
        room_meta: {
          periodLabel: nextDraft.periodLabel.trim(),
          heroImageUrl: nextDraft.heroImageUrl.trim(),
          accessibilityNotes: nextDraft.accessibilityNotes.trim(),
          docentTips: nextDraft.docentTips.trim(),
          visitorHighlights: splitLines(nextDraft.visitorHighlights),
          featuredArtifacts: nextDraft.featuredArtifacts,
        },
      });
      lastSavedRef.current = serializeDraft(nextDraft);
      setSaveLabel("Saved just now");
    } catch (error) {
      setSaveLabel("Save failed");
      setSaveError(error instanceof Error ? error.message : "Unable to save room.");
    }
  });

  useEffect(() => {
    if (!room) {
      return;
    }

    const serialized = serializeDraft(draft);

    if (serialized === lastSavedRef.current) {
      return;
    }

    const timeout = window.setTimeout(() => {
      void saveDraft(draft);
    }, 700);

    return () => window.clearTimeout(timeout);
  }, [draft, room]);

  useEffect(() => {
    if (!room) {
      return;
    }

    return () => {
      const latestDraft = latestDraftRef.current;
      const serialized = serializeDraft(latestDraft);

      if (serialized !== lastSavedRef.current) {
        void onSaveRoom(room.id, {
          name: latestDraft.name.trim(),
          description: latestDraft.description.trim(),
          room_type: latestDraft.roomType.trim(),
          room_meta: {
            periodLabel: latestDraft.periodLabel.trim(),
            heroImageUrl: latestDraft.heroImageUrl.trim(),
            accessibilityNotes: latestDraft.accessibilityNotes.trim(),
            docentTips: latestDraft.docentTips.trim(),
            visitorHighlights: splitLines(latestDraft.visitorHighlights),
            featuredArtifacts: latestDraft.featuredArtifacts,
          },
        }).catch(() => {
          // Global error handling in the store covers failed background flushes.
        });
      }
    };
  }, [onSaveRoom, room]);

  if (!room) {
    return (
      <section className="rounded-[30px] border border-[color:var(--line)] bg-[color:var(--card)] p-8">
        <p className="text-sm text-[color:var(--muted)]">Choose a room to begin editing.</p>
      </section>
    );
  }

  const heroImage = draft.heroImageUrl || room.objects.find((object) => object.image_url)?.image_url || "";

  return (
    <div className="grid gap-6 xl:grid-cols-[1.1fr,0.9fr]">
      <section className="rounded-[30px] border border-[color:var(--line)] bg-[color:var(--card)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
              Rooms
            </p>
            <h3 className="mt-2 text-2xl font-semibold text-[color:var(--ink)]">Interpretation toolkit</h3>
          </div>
          <div className="text-right">
            <StatusBadge status={room.status} />
            <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">{saveLabel}</p>
          </div>
        </div>

        {room.missingFields.length > 0 ? (
          <div className="mt-4 rounded-2xl border border-[#e2c7bc] bg-[#fff5f1] px-4 py-3 text-sm text-[#8a3d30]">
            Still needed: {room.missingFields.join(", ")}.
          </div>
        ) : null}

        {saveError ? (
          <div className="mt-4 rounded-2xl border border-[#e2c7bc] bg-[#fff5f1] px-4 py-3 text-sm text-[#8a3d30]">
            {saveError}
          </div>
        ) : null}

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Room name</span>
            <input
              className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
              value={draft.name}
              onChange={(event) => {
                setSaveLabel("Editing...");
                setDraft((current) => ({ ...current, name: event.target.value }));
              }}
            />
          </label>

          <div className="grid gap-4 md:grid-cols-[1fr,220px]">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Room type</span>
              <input
                className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
                value={draft.roomType}
                onChange={(event) => {
                  setSaveLabel("Editing...");
                  setDraft((current) => ({ ...current, roomType: event.target.value }));
                }}
                placeholder="Reception room"
                list={`room-type-${room.id}`}
              />
              <datalist id={`room-type-${room.id}`}>
                {ROOM_TYPE_SUGGESTIONS.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Period label</span>
              <input
                className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
                value={draft.periodLabel}
                onChange={(event) => {
                  setSaveLabel("Editing...");
                  setDraft((current) => ({ ...current, periodLabel: event.target.value }));
                }}
                placeholder="c. 1820s"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Visitor-facing room description</span>
            <textarea
              className="min-h-32 w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
              value={draft.description}
              onChange={(event) => {
                setSaveLabel("Editing...");
                setDraft((current) => ({ ...current, description: event.target.value }));
              }}
              placeholder="Orient visitors to what this room was used for."
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Visitor highlights</span>
            <textarea
              className="min-h-28 w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
              value={draft.visitorHighlights}
              onChange={(event) => {
                setSaveLabel("Editing...");
                setDraft((current) => ({ ...current, visitorHighlights: event.target.value }));
              }}
              placeholder={"One highlight per line\nOriginal flooring\nCirculation path through the room"}
            />
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Accessibility notes</span>
              <textarea
                className="min-h-28 w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
                value={draft.accessibilityNotes}
                onChange={(event) => {
                  setSaveLabel("Editing...");
                  setDraft((current) => ({ ...current, accessibilityNotes: event.target.value }));
                }}
                placeholder="Lighting, thresholds, seating, and sensory context."
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Docent tips</span>
              <textarea
                className="min-h-28 w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
                value={draft.docentTips}
                onChange={(event) => {
                  setSaveLabel("Editing...");
                  setDraft((current) => ({ ...current, docentTips: event.target.value }));
                }}
                placeholder="Private guidance for guided tours and gallery staff."
              />
            </label>
          </div>

          <div className="rounded-[26px] border border-[color:var(--line)] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[color:var(--ink)]">Room hero image</p>
                <p className="mt-1 text-xs text-[color:var(--muted)]">Upload a room image or reuse an artifact image.</p>
              </div>
              <label className="rounded-full border border-[color:var(--line)] px-4 py-2 text-sm font-semibold text-[color:var(--ink)]">
                Upload image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      setSaveLabel("Saving image...");
                      void onUploadRoomImage(room.id, file);
                    }
                  }}
                />
              </label>
            </div>
            {room.objects.filter((object) => object.image_url).length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {room.objects
                  .filter((object) => object.image_url)
                  .map((object) => (
                    <button
                      key={object.id}
                      type="button"
                      onClick={() => {
                        setSaveLabel("Editing...");
                        setDraft((current) => ({ ...current, heroImageUrl: object.image_url }));
                      }}
                      className="rounded-full border border-[color:var(--line)] px-3 py-2 text-sm text-[color:var(--ink)]"
                    >
                      Use {object.title}
                    </button>
                  ))}
              </div>
            ) : null}
          </div>

          <div className="rounded-[26px] border border-[color:var(--line)] bg-white p-4">
            <p className="text-sm font-medium text-[color:var(--ink)]">Featured artifacts</p>
            <p className="mt-1 text-xs text-[color:var(--muted)]">Choose the artifacts that should lead the room page and outputs.</p>
            <div className="mt-3 grid gap-2">
              {room.objects.length === 0 ? (
                <p className="text-sm text-[color:var(--muted)]">Add artifacts in the Artifacts tab to feature them here.</p>
              ) : (
                room.objects.map((object) => {
                  const checked = draft.featuredArtifacts.includes(object.id);

                  return (
                    <label
                      key={object.id}
                      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
                        checked
                          ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]"
                          : "border-[color:var(--line)]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 accent-[color:var(--accent)]"
                        checked={checked}
                        onChange={() => {
                          setSaveLabel("Editing...");
                          setDraft((current) => ({
                            ...current,
                            featuredArtifacts: checked
                              ? current.featuredArtifacts.filter((entry) => entry !== object.id)
                              : [...current.featuredArtifacts, object.id],
                          }));
                        }}
                      />
                      <span>
                        <span className="block font-semibold text-[color:var(--ink)]">{object.title}</span>
                        <span className="mt-1 block text-xs text-[color:var(--muted)]">{object.description}</span>
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[30px] border border-[color:var(--line)] bg-[linear-gradient(180deg,rgba(255,252,247,0.98),rgba(248,240,227,0.98))] p-6">
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">Room preview</p>
        <div className="mt-4 overflow-hidden rounded-[28px] border border-[color:var(--line)] bg-white">
          {heroImage ? (
            <div className="relative h-56 w-full bg-[color:var(--accent-soft)]">
              <Image
                src={heroImage}
                alt={room.name}
                fill
                className="object-cover"
                sizes="(max-width: 1280px) 100vw, 500px"
                unoptimized
              />
            </div>
          ) : null}
          <div className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={room.status} />
              {draft.roomType ? (
                <span className="rounded-full bg-[color:var(--paper)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
                  {draft.roomType}
                </span>
              ) : null}
              {draft.periodLabel ? (
                <span className="rounded-full bg-[color:var(--green-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#355c48]">
                  {draft.periodLabel}
                </span>
              ) : null}
            </div>
            <h4 className="mt-4 text-3xl font-semibold text-[color:var(--ink)]">{draft.name || "Untitled room"}</h4>
            <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
              {draft.description || "Add a room description to preview the public room page."}
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">Visitor highlights</p>
                <ul className="mt-2 space-y-2 text-sm leading-6 text-[color:var(--ink)]">
                  {(splitLines(draft.visitorHighlights).length > 0 ? splitLines(draft.visitorHighlights) : ["Add visitor highlights to guide attention."]).map((highlight) => (
                    <li key={highlight} className="rounded-2xl bg-[color:var(--paper)] px-4 py-3">
                      {highlight}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">Accessibility notes</p>
                <p className="mt-2 rounded-2xl bg-[color:var(--paper)] px-4 py-3 text-sm leading-6 text-[color:var(--ink)]">
                  {draft.accessibilityNotes || "Accessibility notes will appear here."}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">Featured artifacts</p>
                <div className="mt-2 space-y-2">
                  {(draft.featuredArtifacts.length > 0
                    ? draft.featuredArtifacts
                        .map((artifactId) => room.objects.find((object) => object.id === artifactId))
                        .filter((object): object is Room["objects"][number] => Boolean(object))
                    : room.objects.slice(0, 3)
                  ).map((object) => (
                    <div key={object.id} className="rounded-2xl bg-[color:var(--paper)] px-4 py-3 text-sm text-[color:var(--ink)]">
                      <p className="font-semibold">{object.title}</p>
                      <p className="mt-1 text-[color:var(--muted)]">{object.description}</p>
                    </div>
                  ))}
                  {room.objects.length === 0 ? (
                    <p className="rounded-2xl bg-[color:var(--paper)] px-4 py-3 text-sm text-[color:var(--muted)]">
                      Add artifacts to build this room preview out.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
