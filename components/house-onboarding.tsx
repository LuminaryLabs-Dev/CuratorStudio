"use client";

import { FormEvent, useMemo, useState } from "react";
import { HouseImportSearch } from "@/components/house-import-search";
import { House, ImportedHouseDetail, PREDEFINED_ROOMS } from "@/lib/types";

type HouseOnboardingProps = {
  houses: House[];
  selectedHouseId: string | null;
  saving: boolean;
  onCreateHouse: (payload: {
    name: string;
    location: string;
    roomNames: string[];
    sourceType?: "manual" | "habs" | "nema";
    sourceId?: string;
    sourceUrl?: string;
    sourcePayload?: ImportedHouseDetail | null;
  }) => Promise<void>;
  onSelectHouse: (houseId: string) => void;
  onDeleteHouse: (houseId: string) => Promise<void>;
};

export function HouseOnboarding({
  houses,
  selectedHouseId,
  saving,
  onCreateHouse,
  onSelectHouse,
  onDeleteHouse,
}: HouseOnboardingProps) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [selectedRooms, setSelectedRooms] = useState<string[]>(["Parlor", "Kitchen"]);
  const [selectedImport, setSelectedImport] = useState<ImportedHouseDetail | null>(null);

  const selectedCountLabel = useMemo(() => {
    if (selectedRooms.length === 0) {
      return "Choose at least one room to begin.";
    }

    return `${selectedRooms.length} room${selectedRooms.length === 1 ? "" : "s"} selected`;
  }, [selectedRooms.length]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!name.trim() || selectedRooms.length === 0) {
      return;
    }

    await onCreateHouse({
      name: name.trim(),
      location: location.trim(),
      roomNames: selectedRooms,
      sourceType: selectedImport?.sourceType,
      sourceId: selectedImport?.sourceId,
      sourceUrl: selectedImport?.detailUrl,
      sourcePayload: selectedImport,
    });

    setName("");
    setLocation("");
    setSelectedRooms(["Parlor", "Kitchen"]);
    setSelectedImport(null);
  };

  return (
    <aside className="space-y-6">
      <HouseImportSearch
        selectedImport={selectedImport}
        onSelectImport={(detail) => {
          setSelectedImport(detail);
          setName(detail.displayName);
          setLocation(detail.location);
        }}
      />

      <section className="rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-6 shadow-[0_30px_80px_rgba(85,53,30,0.08)]">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">
          Onboarding
        </p>
        <h2 className="mt-3 text-3xl font-semibold text-[color:var(--ink)]">
          Create a house in one pass
        </h2>
        <p className="mt-3 text-sm leading-6 text-[color:var(--muted)]">
          Start with the house name, choose the rooms you need, and continue right into story writing.
        </p>

        {selectedImport ? (
          <div className="mt-4 rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--muted)]">
            Prefilled from HABS. You can change anything below before creating the house.
          </div>
        ) : null}

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">House name</span>
            <input
              className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Smith House"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Location</span>
            <input
              className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Salem, Massachusetts"
            />
          </label>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-[color:var(--ink)]">Select rooms</span>
              <span className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                {selectedCountLabel}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {PREDEFINED_ROOMS.map((room) => {
                const active = selectedRooms.includes(room);

                return (
                  <label
                    key={room}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition ${
                      active
                        ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)] text-[color:var(--ink)]"
                        : "border-[color:var(--line)] bg-white text-[color:var(--muted)] hover:border-[color:var(--accent)]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[color:var(--accent)]"
                      checked={active}
                      onChange={() =>
                        setSelectedRooms((current) =>
                          current.includes(room)
                            ? current.filter((entry) => entry !== room)
                            : [...current, room],
                        )
                      }
                    />
                    {room}
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-full bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={saving || !name.trim() || selectedRooms.length === 0}
          >
            Continue
          </button>
        </form>
      </section>

      <section className="rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">
              Houses
            </p>
            <h3 className="mt-2 text-xl font-semibold text-[color:var(--ink)]">Switch between projects</h3>
          </div>
          <span className="rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
            {houses.length}
          </span>
        </div>

        <div className="mt-4 space-y-2">
          {houses.map((house) => {
            const active = house.id === selectedHouseId;

            return (
              <div
                key={house.id}
                className={`rounded-2xl border px-4 py-3 transition ${
                  active
                    ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]"
                    : "border-[color:var(--line)] bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectHouse(house.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-sm font-semibold text-[color:var(--ink)]">{house.name}</p>
                    <p className="mt-1 text-xs text-[color:var(--muted)]">
                      {house.location || "Location not added yet"}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Delete ${house.name}? This removes its rooms, stories, artifacts, and tours.`)) {
                        void onDeleteHouse(house.id);
                      }
                    }}
                    className="rounded-full border border-[#d8a39a] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#8a3d30]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
