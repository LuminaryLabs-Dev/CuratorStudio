"use client";

import { startTransition, useEffect } from "react";
import { HouseDashboard } from "@/components/house-dashboard";
import { HouseOnboarding } from "@/components/house-onboarding";
import { useCuratorStore } from "@/stores/curator-store";

export function CuratorApp() {
  const {
    houses,
    selectedHouseId,
    bundle,
    selectedRoomId,
    loading,
    saving,
    error,
    initialize,
    clearError,
    createHouse,
    deleteHouse,
    selectHouse,
    selectRoom,
    createRoom,
    reorderRooms,
    saveRoom,
    uploadRoomImage,
    createStory,
    saveStory,
    createArtifact,
    saveArtifact,
    createTour,
    saveTour,
  } = useCuratorStore();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  return (
    <main className="mx-auto w-full max-w-[1600px] px-4 py-10 sm:px-6 lg:px-8">
      <section className="relative overflow-hidden rounded-[36px] border border-[color:var(--line)] bg-[radial-gradient(circle_at_top_left,rgba(199,127,84,0.28),transparent_38%),radial-gradient(circle_at_bottom_right,rgba(82,117,97,0.22),transparent_35%),linear-gradient(180deg,rgba(255,252,247,0.98),rgba(247,239,227,0.98))] p-8 shadow-[0_40px_120px_rgba(85,53,30,0.12)]">
        <div className="relative z-10 grid gap-6 lg:grid-cols-[1.4fr,0.8fr] lg:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-[color:var(--accent)]">Curator Studio</p>
            <h1 className="mt-4 max-w-4xl text-5xl font-semibold leading-[1.05] text-[color:var(--ink)] sm:text-6xl">
              Compact editorial workspaces for historic house museums.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)]">
              Build rooms, stories, artifacts, tours, and outputs from one tabbed house bundle without hunting through a long dashboard.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["Overview", "see progress and missing content at a glance"],
              ["Artifacts", "manage room-scoped content across stories"],
              ["Outputs", "preview QR, docent, and label exports anytime"],
            ].map(([value, label]) => (
              <div
                key={value}
                className="rounded-[24px] border border-[color:var(--line)] bg-white/70 p-4 backdrop-blur"
              >
                <p className="text-xl font-semibold text-[color:var(--ink)]">{value}</p>
                <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {error ? (
        <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[#c8755a] bg-[#fff4ef] px-5 py-4">
          <p className="text-sm text-[#7c2e20]">{error}</p>
          <button
            type="button"
            onClick={clearError}
            className="rounded-full border border-[#d3a696] px-4 py-2 text-sm font-semibold text-[#7c2e20]"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="mt-8">
        {houses.length === 0 || !bundle ? (
          <div className="mx-auto max-w-[420px]">
            <HouseOnboarding
              houses={houses}
              selectedHouseId={selectedHouseId}
              saving={saving}
              onCreateHouse={createHouse}
              onDeleteHouse={deleteHouse}
              onSelectHouse={(houseId) =>
                startTransition(() => {
                  void selectHouse(houseId);
                })
              }
            />
          </div>
        ) : (
          <HouseDashboard
            houses={houses}
            selectedHouseId={selectedHouseId}
            bundle={bundle}
            selectedRoomId={selectedRoomId}
            loading={loading}
            saving={saving}
            onSelectHouse={selectHouse}
            onDeleteHouse={deleteHouse}
            onSelectRoom={selectRoom}
            onCreateHouse={createHouse}
            onAddRoom={(roomName) =>
              bundle ? createRoom({ houseId: bundle.house.id, name: roomName }) : Promise.resolve()
            }
            onReorderRooms={reorderRooms}
            onSaveRoom={saveRoom}
            onUploadRoomImage={uploadRoomImage}
            onCreateStory={createStory}
            onSaveStory={saveStory}
            onCreateArtifact={createArtifact}
            onSaveArtifact={saveArtifact}
            onCreateTour={(payload) =>
              bundle ? createTour({ houseId: bundle.house.id, ...payload }) : Promise.resolve()
            }
            onSaveTour={saveTour}
          />
        )}
      </div>
    </main>
  );
}
