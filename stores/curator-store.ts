"use client";

import { create } from "zustand";
import {
  House,
  HouseBundle,
  ImportedHouseDetail,
  MuseumObject,
  Room,
  RoomMeta,
  Story,
  Tour,
} from "@/lib/types";

type CreateHouseInput = {
  name: string;
  location: string;
  roomNames: string[];
  sourceType?: "manual" | "habs" | "nema";
  sourceId?: string;
  sourceUrl?: string;
  sourcePayload?: ImportedHouseDetail | null;
};

type CuratorStore = {
  houses: House[];
  selectedHouseId: string | null;
  bundle: HouseBundle | null;
  selectedRoomId: string | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  initialize: () => Promise<void>;
  loadHouseData: (houseId: string) => Promise<void>;
  selectHouse: (houseId: string) => Promise<void>;
  selectRoom: (roomId: string) => void;
  createHouse: (input: CreateHouseInput) => Promise<void>;
  deleteHouse: (houseId: string) => Promise<void>;
  createRoom: (payload: { houseId: string; name: string }) => Promise<void>;
  saveRoom: (
    roomId: string,
    payload: Partial<Pick<Room, "name" | "description" | "order_index" | "room_type">> & {
      room_meta?: Partial<RoomMeta>;
    },
  ) => Promise<void>;
  uploadRoomImage: (roomId: string, file: File) => Promise<void>;
  reorderRooms: (roomIds: string[]) => Promise<void>;
  createStory: (roomId: string) => Promise<void>;
  saveStory: (
    storyId: string,
    roomId: string,
    payload: {
      title?: string;
      narrative?: string;
      promptData?: Record<string, string>;
      objectIds?: string[];
    },
  ) => Promise<void>;
  createArtifact: (formData: FormData) => Promise<void>;
  saveArtifact: (
    artifactId: string,
    payload: {
      title?: string;
      description?: string;
      roomId?: string;
      storyIds?: string[];
    },
  ) => Promise<void>;
  createTour: (payload: { houseId: string; name: string; roomIds: string[] }) => Promise<void>;
  saveTour: (tourId: string, payload: { name?: string; roomIds?: string[] }) => Promise<void>;
  clearError: () => void;
};

async function fetchJson<T>(input: RequestInfo, init?: RequestInit) {
  const response = await fetch(input, {
    ...init,
    cache: "no-store",
  });

  if (!response.ok) {
    let message = "Something went wrong.";
    try {
      const error = (await response.json()) as { error?: string };
      message = error.error ?? message;
    } catch {
      // Ignore parse failures.
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

function recomputeProgress(bundle: HouseBundle) {
  const stories = bundle.rooms.flatMap((room) => room.stories);

  return {
    rooms: {
      complete: bundle.rooms.filter((room) => room.status === "complete").length,
      total: bundle.rooms.length,
    },
    stories: {
      complete: stories.filter((story) => story.status === "complete").length,
      total: stories.length,
    },
    artifacts: {
      complete: bundle.objects.filter((object) => object.status === "complete").length,
      total: bundle.objects.length,
    },
    tours: {
      complete: bundle.tours.filter((tour) => tour.status === "complete").length,
      total: bundle.tours.length,
    },
    outputsReady:
      bundle.rooms.length > 0 &&
      stories.length > 0 &&
      bundle.objects.length > 0 &&
      bundle.rooms.every((room) => room.status === "complete"),
    attention: [
      ...bundle.rooms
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
      ...bundle.objects
        .filter((object) => object.status !== "complete")
        .map((object) => ({
          id: object.id,
          entityType: "artifact" as const,
          title: object.title || "Untitled artifact",
          description: `Needs ${object.missingFields.join(", ")}.`,
          roomId: object.room_id ?? undefined,
          status: object.status,
        })),
    ].slice(0, 8),
  };
}

function updateBundleStory(bundle: HouseBundle | null, roomId: string, story: Story) {
  if (!bundle) {
    return bundle;
  }

  const rooms = bundle.rooms.map((room) => {
    if (room.id !== roomId) {
      return room;
    }

    const stories = room.stories.map((entry) => (entry.id === story.id ? story : entry));
    const objects = room.objects.map((object) => {
      const storyIds = stories
        .filter((entry) => entry.objects.some((storyObject) => storyObject.id === object.id))
        .map((entry) => entry.id);

      return {
        ...object,
        story_ids: storyIds,
        linked_story_count: storyIds.length,
      };
    });

    return {
      ...room,
      stories,
      objects,
    };
  });

  const roomObjects = rooms.find((room) => room.id === roomId)?.objects ?? [];
  const nextObjects = bundle.objects.map((object) => {
    const roomObject = roomObjects.find((entry) => entry.id === object.id);
    return roomObject ?? object;
  });

  return {
    ...bundle,
    rooms,
    objects: nextObjects,
    progress: recomputeProgress({
      ...bundle,
      rooms,
      objects: nextObjects,
    }),
  };
}

export const useCuratorStore = create<CuratorStore>((set, get) => ({
  houses: [],
  selectedHouseId: null,
  bundle: null,
  selectedRoomId: null,
  loading: false,
  saving: false,
  error: null,

  initialize: async () => {
    set({ loading: true, error: null });

    try {
      const houses = await fetchJson<House[]>("/api/houses");
      const selectedHouseId = houses[0]?.id ?? null;

      set({ houses, selectedHouseId });

      if (selectedHouseId) {
        await get().loadHouseData(selectedHouseId);
        if (!get().bundle) {
          set({ selectedHouseId: null, selectedRoomId: null });
        }
      } else {
        set({ bundle: null, selectedRoomId: null });
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to load the app." });
    } finally {
      set({ loading: false });
    }
  },

  loadHouseData: async (houseId) => {
    set({ loading: true, error: null });

    try {
      const bundle = await fetchJson<HouseBundle>(`/api/houses/${houseId}`);
      const currentSelectedRoomId = get().selectedRoomId;
      const selectedRoomId = bundle.rooms.some((room) => room.id === currentSelectedRoomId)
        ? currentSelectedRoomId
        : bundle.rooms[0]?.id ?? null;

      set({
        bundle,
        selectedHouseId: houseId,
        selectedRoomId,
      });
    } catch (error) {
      set({
        bundle: null,
        selectedRoomId: null,
        error: error instanceof Error ? error.message : "Unable to load house data.",
      });
    } finally {
      set({ loading: false });
    }
  },

  selectHouse: async (houseId) => {
    await get().loadHouseData(houseId);
  },

  selectRoom: (roomId) => set({ selectedRoomId: roomId }),

  createHouse: async (input) => {
    set({ saving: true, error: null });

    try {
      await fetchJson<House>("/api/houses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      const houses = await fetchJson<House[]>("/api/houses");
      const nextHouseId = houses[0]?.id ?? null;

      set({ houses, selectedHouseId: nextHouseId });

      if (nextHouseId) {
        await get().loadHouseData(nextHouseId);
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to create house." });
    } finally {
      set({ saving: false });
    }
  },

  deleteHouse: async (houseId) => {
    set({ saving: true, error: null });

    try {
      const houses = await fetchJson<House[]>(`/api/houses/${houseId}`, {
        method: "DELETE",
      });
      const currentSelectedHouseId = get().selectedHouseId;
      const nextHouseId =
        currentSelectedHouseId === houseId
          ? houses[0]?.id ?? null
          : (houses.find((house) => house.id === currentSelectedHouseId)?.id ?? houses[0]?.id ?? null);

      set({
        houses,
        selectedHouseId: nextHouseId,
      });

      if (nextHouseId) {
        await get().loadHouseData(nextHouseId);
      } else {
        set({
          bundle: null,
          selectedRoomId: null,
        });
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to delete house." });
    } finally {
      set({ saving: false });
    }
  },

  createRoom: async ({ houseId, name }) => {
    set({ saving: true, error: null });

    try {
      await fetchJson<Room[]>("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ houseId, name }),
      });

      await get().loadHouseData(houseId);
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to add room." });
    } finally {
      set({ saving: false });
    }
  },

  saveRoom: async (roomId, payload) => {
    set({ saving: true, error: null });

    try {
      await fetchJson<Room>(`/api/rooms/${roomId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const selectedHouseId = get().selectedHouseId;
      if (selectedHouseId) {
        await get().loadHouseData(selectedHouseId);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save room.";
      set({ error: error instanceof Error ? error.message : "Unable to save room." });
      throw new Error(message);
    } finally {
      set({ saving: false });
    }
  },

  uploadRoomImage: async (roomId, file) => {
    set({ saving: true, error: null });

    try {
      const formData = new FormData();
      formData.set("image", file);
      await fetchJson<Room>(`/api/rooms/${roomId}/image`, {
        method: "POST",
        body: formData,
      });

      const selectedHouseId = get().selectedHouseId;
      if (selectedHouseId) {
        await get().loadHouseData(selectedHouseId);
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to upload room image." });
    } finally {
      set({ saving: false });
    }
  },

  reorderRooms: async (roomIds) => {
    set({ saving: true, error: null });

    try {
      await Promise.all(
        roomIds.map((roomId, index) =>
          fetchJson<Room>(`/api/rooms/${roomId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ order_index: index }),
          }),
        ),
      );

      const selectedHouseId = get().selectedHouseId;
      if (selectedHouseId) {
        await get().loadHouseData(selectedHouseId);
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to reorder rooms." });
    } finally {
      set({ saving: false });
    }
  },

  createStory: async (roomId) => {
    set({ saving: true, error: null });

    try {
      await fetchJson<Story[]>("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
      });

      const selectedHouseId = get().selectedHouseId;
      if (selectedHouseId) {
        await get().loadHouseData(selectedHouseId);
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to create story." });
    } finally {
      set({ saving: false });
    }
  },

  saveStory: async (storyId, roomId, payload) => {
    try {
      const story = await fetchJson<Story>(`/api/stories/${storyId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      set((state) => ({
        bundle: updateBundleStory(state.bundle, roomId, story),
      }));
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to save story." });
    }
  },

  createArtifact: async (formData) => {
    set({ saving: true, error: null });

    try {
      await fetchJson<{ object: MuseumObject }>("/api/objects", {
        method: "POST",
        body: formData,
      });

      const selectedHouseId = get().selectedHouseId;
      if (selectedHouseId) {
        await get().loadHouseData(selectedHouseId);
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to create artifact." });
    } finally {
      set({ saving: false });
    }
  },

  saveArtifact: async (artifactId, payload) => {
    set({ saving: true, error: null });

    try {
      await fetchJson<MuseumObject>(`/api/objects/${artifactId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const selectedHouseId = get().selectedHouseId;
      if (selectedHouseId) {
        await get().loadHouseData(selectedHouseId);
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to save artifact." });
    } finally {
      set({ saving: false });
    }
  },

  createTour: async ({ houseId, name, roomIds }) => {
    set({ saving: true, error: null });

    try {
      await fetchJson<Tour[]>("/api/tours", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ houseId, name, roomIds }),
      });

      await get().loadHouseData(houseId);
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to create tour." });
    } finally {
      set({ saving: false });
    }
  },

  saveTour: async (tourId, payload) => {
    set({ saving: true, error: null });

    try {
      await fetchJson<Tour>(`/api/tours/${tourId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const selectedHouseId = get().selectedHouseId;
      if (selectedHouseId) {
        await get().loadHouseData(selectedHouseId);
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to save tour." });
    } finally {
      set({ saving: false });
    }
  },

  clearError: () => set({ error: null }),
}));
