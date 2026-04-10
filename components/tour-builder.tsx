"use client";

import { useState } from "react";
import { DndContext, DragEndEvent, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Room, Tour } from "@/lib/types";

type TourBuilderProps = {
  rooms: Room[];
  tours: Tour[];
  onCreateTour: (payload: { name: string; roomIds: string[] }) => Promise<void>;
  onSaveTour: (tourId: string, payload: { name?: string; roomIds?: string[] }) => Promise<void>;
};

function SortableTourRoom({ room }: { room: Room }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: room.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className="flex items-center justify-between rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3"
    >
      <span className="text-sm font-semibold text-[color:var(--ink)]">{room.name}</span>
      <span
        {...attributes}
        {...listeners}
        className="cursor-grab rounded-full border border-[color:var(--line)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]"
      >
        Drag
      </span>
    </div>
  );
}

export function TourBuilder({ rooms, tours, onCreateTour, onSaveTour }: TourBuilderProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const [selectedTourId, setSelectedTourId] = useState<string | null>(tours[0]?.id ?? null);
  const [newTourName, setNewTourName] = useState("");
  const resolvedSelectedTourId = tours.some((tour) => tour.id === selectedTourId)
    ? selectedTourId
    : tours[0]?.id ?? null;
  const selectedTour =
    tours.find((tour) => tour.id === resolvedSelectedTourId) ?? tours[0] ?? null;

  const handleDragEnd = async (event: DragEndEvent) => {
    if (!selectedTour) {
      return;
    }

    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = selectedTour.rooms.findIndex((room) => room.id === active.id);
    const newIndex = selectedTour.rooms.findIndex((room) => room.id === over.id);
    const nextRooms = arrayMove(selectedTour.rooms, oldIndex, newIndex);

    await onSaveTour(selectedTour.id, {
      roomIds: nextRooms.map((room) => room.id),
    });
  };

  return (
    <section id="tours" className="rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">Tours</p>
          <h3 className="mt-2 text-2xl font-semibold text-[color:var(--ink)]">Tour Builder</h3>
        </div>
        <span className="rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
          {tours.length}/2 tours
        </span>
      </div>

      <div className="mt-5 grid gap-6 xl:grid-cols-[280px,1fr]">
        <div className="space-y-3">
          {tours.map((tour) => {
            const active = tour.id === selectedTour?.id;

            return (
              <button
                key={tour.id}
                type="button"
                onClick={() => setSelectedTourId(tour.id)}
                className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                  active
                    ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]"
                    : "border-[color:var(--line)] bg-white hover:border-[color:var(--accent)]"
                }`}
              >
                <span className="block text-sm font-semibold text-[color:var(--ink)]">{tour.name}</span>
                <span className="mt-1 block text-xs text-[color:var(--muted)]">
                  {tour.rooms.length} stops
                </span>
              </button>
            );
          })}

          <div className="rounded-2xl border border-[color:var(--line)] bg-white p-4">
            <p className="text-sm font-medium text-[color:var(--ink)]">Create another tour</p>
            <input
              className="mt-3 w-full rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
              value={newTourName}
              onChange={(event) => setNewTourName(event.target.value)}
              placeholder="Family Highlights"
            />
            <button
              type="button"
              onClick={() =>
                void onCreateTour({
                  name: newTourName.trim(),
                  roomIds: rooms.map((room) => room.id),
                }).then(() => setNewTourName(""))
              }
              className="mt-3 w-full rounded-full border border-[color:var(--line)] px-4 py-2 text-sm font-semibold text-[color:var(--ink)] transition hover:border-[color:var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={tours.length >= 2 || !newTourName.trim()}
            >
              Add tour
            </button>
          </div>
        </div>

        <div className="rounded-[24px] border border-[color:var(--line)] bg-white p-5">
          {selectedTour ? (
            <TourDetails
              key={selectedTour.id}
              tour={selectedTour}
              sensors={sensors}
              onDragEnd={handleDragEnd}
              onSaveTour={onSaveTour}
            />
          ) : (
            <p className="text-sm text-[color:var(--muted)]">Create a tour to begin ordering rooms.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function TourDetails({
  tour,
  sensors,
  onDragEnd,
  onSaveTour,
}: {
  tour: Tour;
  sensors: ReturnType<typeof useSensors>;
  onDragEnd: (event: DragEndEvent) => Promise<void>;
  onSaveTour: TourBuilderProps["onSaveTour"];
}) {
  const [tourName, setTourName] = useState(tour.name);

  return (
    <>
      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Tour name</span>
        <div className="flex gap-3">
          <input
            className="w-full rounded-2xl border border-[color:var(--line)] px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
            value={tourName}
            onChange={(event) => setTourName(event.target.value)}
          />
          <button
            type="button"
            onClick={() => void onSaveTour(tour.id, { name: tourName.trim() })}
            className="rounded-full bg-[color:var(--ink)] px-5 py-3 text-sm font-semibold text-[color:var(--paper)] transition hover:brightness-110"
          >
            Save
          </button>
        </div>
      </label>

      <p className="mt-5 text-sm font-medium text-[color:var(--ink)]">Drag rooms into tour order</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => void onDragEnd(event)}>
        <SortableContext items={tour.rooms.map((room) => room.id)} strategy={verticalListSortingStrategy}>
          <div className="mt-3 space-y-3">
            {tour.rooms.map((room) => (
              <SortableTourRoom key={room.id} room={room} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </>
  );
}
