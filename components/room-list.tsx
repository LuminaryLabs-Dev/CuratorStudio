"use client";

import { FormEvent, useMemo, useState } from "react";
import { DndContext, DragEndEvent, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { PREDEFINED_ROOMS, Room } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";

type RoomListProps = {
  rooms: Array<Room & { stories: Array<{ id: string }> }>;
  selectedRoomId: string | null;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onSelectRoom: (roomId: string) => void;
  onReorderRooms?: (roomIds: string[]) => Promise<void>;
  onAddRoom?: (roomName: string) => Promise<void>;
  showAddRoom?: boolean;
};

function SortableRoom({
  room,
  selected,
  canDrag,
  onSelect,
}: {
  room: Room & { stories: Array<{ id: string }> };
  selected: boolean;
  canDrag: boolean;
  onSelect: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: room.id,
    disabled: !canDrag,
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onSelect}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={`w-full rounded-[22px] border px-4 py-4 text-left transition ${
        selected
          ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]"
          : "border-[color:var(--line)] bg-white hover:border-[color:var(--accent)]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[color:var(--ink)]">{room.name || "Untitled room"}</p>
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            {room.stories.length} stories, {room.objects.length} artifacts
          </p>
        </div>
        <StatusBadge status={room.status} />
      </div>
      <p className="mt-3 line-clamp-2 text-sm leading-6 text-[color:var(--muted)]">
        {room.description || "Add orientation copy for this room."}
      </p>
      {canDrag ? (
        <span
          {...attributes}
          {...listeners}
          className="mt-3 inline-flex rounded-full border border-[color:var(--line)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]"
        >
          Drag order
        </span>
      ) : null}
    </button>
  );
}

export function RoomList({
  rooms,
  selectedRoomId,
  searchValue,
  onSearchChange,
  onSelectRoom,
  onReorderRooms,
  onAddRoom,
  showAddRoom = false,
}: RoomListProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const [customRoomName, setCustomRoomName] = useState("");
  const filteredRooms = useMemo(() => {
    const search = searchValue.trim().toLowerCase();

    if (!search) {
      return rooms;
    }

    return rooms.filter((room) => {
      return (
        room.name.toLowerCase().includes(search) ||
        room.description.toLowerCase().includes(search) ||
        room.room_type.toLowerCase().includes(search)
      );
    });
  }, [rooms, searchValue]);
  const remainingSuggestions = PREDEFINED_ROOMS.filter(
    (roomName) => !rooms.some((room) => room.name.toLowerCase() === roomName.toLowerCase()),
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    if (!onReorderRooms) {
      return;
    }

    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = filteredRooms.findIndex((room) => room.id === active.id);
    const newIndex = filteredRooms.findIndex((room) => room.id === over.id);

    if (oldIndex < 0 || newIndex < 0) {
      return;
    }

    const nextVisible = arrayMove(filteredRooms, oldIndex, newIndex).map((room) => room.id);
    const hidden = rooms.filter((room) => !nextVisible.includes(room.id)).map((room) => room.id);
    await onReorderRooms([...nextVisible, ...hidden]);
  };

  const handleCustomRoomSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!onAddRoom || !customRoomName.trim()) {
      return;
    }

    await onAddRoom(customRoomName.trim());
    setCustomRoomName("");
  };

  return (
    <aside className="rounded-[30px] border border-[color:var(--line)] bg-[color:var(--card)] p-5 shadow-[0_24px_80px_rgba(85,53,30,0.08)]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">Rooms</p>
          <h3 className="mt-2 text-xl font-semibold text-[color:var(--ink)]">House outline</h3>
        </div>
        <span className="rounded-full bg-[color:var(--paper)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
          {rooms.length}
        </span>
      </div>

      <label className="mt-4 block">
        <span className="sr-only">Search rooms</span>
        <input
          className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search rooms, types, or notes"
        />
      </label>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => void handleDragEnd(event)}>
        <SortableContext items={filteredRooms.map((room) => room.id)} strategy={verticalListSortingStrategy}>
          <div className="mt-4 space-y-3">
            {filteredRooms.map((room) => (
              <SortableRoom
                key={room.id}
                room={room}
                selected={room.id === selectedRoomId}
                canDrag={Boolean(onReorderRooms)}
                onSelect={() => onSelectRoom(room.id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {showAddRoom ? (
        <div className="mt-5 border-t border-[color:var(--line)] pt-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">Add room</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {remainingSuggestions.map((roomName) => (
              <button
                key={roomName}
                type="button"
                onClick={() => onAddRoom && void onAddRoom(roomName)}
                className="rounded-full border border-[color:var(--line)] bg-white px-3 py-2 text-sm text-[color:var(--ink)] transition hover:border-[color:var(--accent)]"
              >
                {roomName}
              </button>
            ))}
          </div>

          <form className="mt-3 flex gap-2" onSubmit={handleCustomRoomSubmit}>
            <input
              className="min-w-0 flex-1 rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
              value={customRoomName}
              onChange={(event) => setCustomRoomName(event.target.value)}
              placeholder="Custom room name"
            />
            <button
              type="submit"
              className="rounded-full bg-[color:var(--ink)] px-4 py-3 text-sm font-semibold text-[color:var(--paper)] disabled:opacity-50"
              disabled={!customRoomName.trim()}
            >
              Add
            </button>
          </form>
        </div>
      ) : null}
    </aside>
  );
}
