"use client";

import { useDeferredValue, useEffect, useEffectEvent, useRef, useState } from "react";
import { Room, STORY_PROMPTS, Story } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";

type StoryEditorProps = {
  room: (Room & { stories: Story[] }) | null;
  selectedStoryId: string | null;
  onSelectStory: (storyId: string) => void;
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
  onOpenArtifacts: () => void;
};

type StoryDraft = {
  title: string;
  narrative: string;
  promptData: Record<string, string>;
  objectIds: string[];
};

function buildDraft(story: Story): StoryDraft {
  return {
    title: story.title,
    narrative: story.narrative,
    promptData: story.prompt_data,
    objectIds: story.objects.map((object) => object.id),
  };
}

export function StoryEditor({
  room,
  selectedStoryId,
  onSelectStory,
  onCreateStory,
  onSaveStory,
  onOpenArtifacts,
}: StoryEditorProps) {
  const stories = room?.stories ?? [];
  const selectedStory = stories.find((story) => story.id === selectedStoryId) ?? stories[0] ?? null;

  if (!room) {
    return (
      <section className="rounded-[30px] border border-[color:var(--line)] bg-[color:var(--card)] p-8">
        <p className="text-sm text-[color:var(--muted)]">Choose a room to start writing.</p>
      </section>
    );
  }

  return (
    <section className="rounded-[30px] border border-[color:var(--line)] bg-[color:var(--card)] p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">Stories</p>
          <h3 className="mt-2 text-2xl font-semibold text-[color:var(--ink)]">Interpretive stories for {room.name}</h3>
        </div>
        <button
          type="button"
          onClick={() => void onCreateStory(room.id)}
          className="rounded-full border border-[color:var(--line)] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--ink)] transition hover:border-[color:var(--accent)]"
        >
          Add story
        </button>
      </div>

      {room.missingFields.includes("at least one story") ? (
        <div className="mt-4 rounded-2xl border border-[#e2c7bc] bg-[#fff5f1] px-4 py-3 text-sm text-[#8a3d30]">
          This room needs at least one story before it is considered complete.
        </div>
      ) : null}

      <div className="mt-5 grid gap-6 xl:grid-cols-[260px,1fr,340px]">
        <div className="space-y-3">
          {stories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[color:var(--line)] bg-white px-4 py-5 text-sm text-[color:var(--muted)]">
              Add the first story for this room.
            </div>
          ) : (
            stories.map((story, index) => {
              const active = story.id === selectedStory?.id;

              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => onSelectStory(story.id)}
                  className={`w-full rounded-2xl border px-4 py-4 text-left transition ${
                    active
                      ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]"
                      : "border-[color:var(--line)] bg-white hover:border-[color:var(--accent)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
                        Story {index + 1}
                      </span>
                      <span className="mt-1 block text-sm font-semibold text-[color:var(--ink)]">
                        {story.title || "Untitled story"}
                      </span>
                    </div>
                    <StatusBadge status={story.status} />
                  </div>
                  <p className="mt-3 text-xs text-[color:var(--muted)]">
                    {story.answeredPromptCount}/3 prompts answered, {story.objects.length} artifacts linked
                  </p>
                </button>
              );
            })
          )}
        </div>

        {selectedStory ? (
          <StoryDraftEditor
            key={selectedStory.id}
            room={room}
            story={selectedStory}
            onSaveStory={onSaveStory}
            onOpenArtifacts={onOpenArtifacts}
          />
        ) : (
          <div className="rounded-2xl border border-dashed border-[color:var(--line)] bg-white px-4 py-5 text-sm text-[color:var(--muted)]">
            Select a story to edit it.
          </div>
        )}

        <StoryPreview story={selectedStory} />
      </div>
    </section>
  );
}

function StoryDraftEditor({
  room,
  story,
  onSaveStory,
  onOpenArtifacts,
}: {
  room: Room;
  story: Story;
  onSaveStory: StoryEditorProps["onSaveStory"];
  onOpenArtifacts: () => void;
}) {
  const [draft, setDraft] = useState<StoryDraft>(buildDraft(story));
  const [saveLabel, setSaveLabel] = useState("Saved");
  const deferredDraft = useDeferredValue(draft);
  const lastSavedRef = useRef(JSON.stringify(buildDraft(story)));

  const saveDraft = useEffectEvent(async (nextDraft: StoryDraft) => {
    await onSaveStory(story.id, room.id, {
      title: nextDraft.title,
      narrative: nextDraft.narrative,
      promptData: nextDraft.promptData,
      objectIds: nextDraft.objectIds,
    });

    lastSavedRef.current = JSON.stringify(nextDraft);
    setSaveLabel("Saved just now");
  });

  useEffect(() => {
    const serialized = JSON.stringify(draft);

    if (serialized === lastSavedRef.current) {
      return;
    }

    const timeout = window.setTimeout(() => {
      void saveDraft(draft);
    }, 700);

    return () => window.clearTimeout(timeout);
  }, [draft]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[color:var(--ink)]">Autosaving narrative draft</p>
        <span className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">{saveLabel}</span>
      </div>

      {story.missingFields.length > 0 ? (
        <div className="rounded-2xl border border-[#e2c7bc] bg-[#fff5f1] px-4 py-3 text-sm text-[#8a3d30]">
          Still needed: {story.missingFields.join(", ")}.
        </div>
      ) : null}

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Story title</span>
        <input
          className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
          value={draft.title}
          onChange={(event) => {
            setSaveLabel("Editing...");
            setDraft((current) => ({ ...current, title: event.target.value }));
          }}
        />
      </label>

      {STORY_PROMPTS.map((prompt) => (
        <label key={prompt} className="block">
          <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">{prompt}</span>
          <textarea
            className="min-h-28 w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
            value={draft.promptData[prompt] ?? ""}
            onChange={(event) => {
              setSaveLabel("Editing...");
              setDraft((current) => ({
                ...current,
                promptData: {
                  ...current.promptData,
                  [prompt]: event.target.value,
                },
              }));
            }}
          />
        </label>
      ))}

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Story summary</span>
        <textarea
          className="min-h-32 w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
          value={draft.narrative}
          onChange={(event) => {
            setSaveLabel("Editing...");
            setDraft((current) => ({ ...current, narrative: event.target.value }));
          }}
        />
      </label>

      <div className="rounded-[26px] border border-[color:var(--line)] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[color:var(--ink)]">Attach room artifacts</p>
            <p className="mt-1 text-xs text-[color:var(--muted)]">Only artifacts already linked to this room are shown here.</p>
          </div>
          <button
            type="button"
            onClick={onOpenArtifacts}
            className="rounded-full border border-[color:var(--line)] px-3 py-2 text-sm font-semibold text-[color:var(--ink)]"
          >
            Create artifact
          </button>
        </div>
        <div className="mt-3 grid gap-2">
          {room.objects.length === 0 ? (
            <p className="text-sm text-[color:var(--muted)]">No room artifacts yet. Create one in the Artifacts tab.</p>
          ) : (
            room.objects.map((object) => {
              const checked = draft.objectIds.includes(object.id);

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
                        objectIds: checked
                          ? current.objectIds.filter((entry) => entry !== object.id)
                          : [...current.objectIds, object.id],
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

      <StoryPreview
        story={{
          ...story,
          ...deferredDraft,
          prompt_data: deferredDraft.promptData,
          objects: room.objects.filter((object) => deferredDraft.objectIds.includes(object.id)),
        }}
        compact
      />
    </div>
  );
}

function StoryPreview({
  story,
  compact = false,
}: {
  story: Pick<Story, "title" | "narrative" | "prompt_data" | "objects" | "status"> | null;
  compact?: boolean;
}) {
  if (!story) {
    return (
      <div className="rounded-[28px] border border-[color:var(--line)] bg-[linear-gradient(180deg,rgba(248,240,227,0.96),rgba(255,255,255,0.96))] p-5">
        <p className="text-sm text-[color:var(--muted)]">Select a story to preview it.</p>
      </div>
    );
  }

  return (
    <div className="rounded-[28px] border border-[color:var(--line)] bg-[linear-gradient(180deg,rgba(248,240,227,0.96),rgba(255,255,255,0.96))] p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">Live preview</p>
        <StatusBadge status={story.status} />
      </div>
      <h4 className="mt-3 text-2xl font-semibold text-[color:var(--ink)]">{story.title || "Untitled story"}</h4>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        {story.narrative || "Your summary will appear here as you type."}
      </p>

      <div className="mt-5 space-y-3">
        {STORY_PROMPTS.map((prompt) => (
          <div key={prompt} className="rounded-2xl bg-white/78 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">{prompt}</p>
            <p className="mt-2 text-sm leading-6 text-[color:var(--ink)]">
              {story.prompt_data[prompt] || "Add a note to see it here."}
            </p>
          </div>
        ))}
      </div>

      {!compact ? (
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">Linked artifacts</p>
          <div className="mt-2 space-y-2">
            {story.objects.length === 0 ? (
              <p className="rounded-2xl bg-white/78 px-4 py-3 text-sm text-[color:var(--muted)]">
                No artifacts linked yet.
              </p>
            ) : (
              story.objects.map((object) => (
                <div key={object.id} className="rounded-2xl bg-white/78 px-4 py-3 text-sm text-[color:var(--ink)]">
                  <p className="font-semibold">{object.title}</p>
                  <p className="mt-1 text-[color:var(--muted)]">{object.description}</p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
