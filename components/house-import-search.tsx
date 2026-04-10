"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import { ImportedHouseCandidate, ImportedHouseDetail } from "@/lib/types";

type HouseImportSearchProps = {
  selectedImport: ImportedHouseDetail | null;
  onSelectImport: (detail: ImportedHouseDetail) => void;
};

async function fetchJson<T>(input: RequestInfo, init?: RequestInit) {
  const response = await fetch(input, {
    ...init,
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Unable to search HABS.");
  }

  return (await response.json()) as T;
}

export function HouseImportSearch({ selectedImport, onSelectImport }: HouseImportSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ImportedHouseCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (query.trim().length < 2) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetchJson<{ results: ImportedHouseCandidate[] }>(
        `/api/import/habs/search?q=${encodeURIComponent(query.trim())}`,
      );
      setResults(response.results);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to search HABS.");
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = async (candidate: ImportedHouseCandidate) => {
    setLoading(true);
    setError(null);

    try {
      const detail = await fetchJson<ImportedHouseDetail>(`/api/import/habs/${candidate.sourceId}`);
      onSelectImport(detail);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to load HABS record.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-6 shadow-[0_30px_80px_rgba(85,53,30,0.08)]">
      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">Search Import</p>
      <h2 className="mt-3 text-3xl font-semibold text-[color:var(--ink)]">Find a house in HABS</h2>
      <p className="mt-3 text-sm leading-6 text-[color:var(--muted)]">
        Search the Library of Congress HABS collection for an existing record, use it to prefill basics, then finish authoring manually in Curator Studio.
      </p>

      <form className="mt-5 flex gap-3" onSubmit={handleSearch}>
        <input
          className="min-w-0 flex-1 rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by house museum or historic house name"
        />
        <button
          type="submit"
          className="rounded-full bg-[color:var(--ink)] px-5 py-3 text-sm font-semibold text-[color:var(--paper)] disabled:opacity-50"
          disabled={loading || query.trim().length < 2}
        >
          {loading ? "Searching..." : "Search HABS"}
        </button>
      </form>

      {error ? (
        <div className="mt-4 rounded-2xl border border-[#e2c7bc] bg-[#fff5f1] px-4 py-3 text-sm text-[#8a3d30]">
          {error}
        </div>
      ) : null}

      {results.length > 0 ? (
        <div className="mt-5 grid gap-3">
          {results.map((candidate) => (
            <button
              key={candidate.sourceId}
              type="button"
              onClick={() => void handleSelect(candidate)}
              className={`grid gap-4 rounded-[24px] border p-4 text-left transition sm:grid-cols-[120px,1fr] ${
                selectedImport?.sourceId === candidate.sourceId
                  ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]"
                  : "border-[color:var(--line)] bg-white hover:border-[color:var(--accent)]"
              }`}
            >
              <div className="relative h-28 overflow-hidden rounded-2xl bg-[color:var(--paper)]">
                {candidate.thumbnailUrl ? (
                  <Image
                    src={candidate.thumbnailUrl}
                    alt={candidate.displayName}
                    fill
                    className="object-cover"
                    sizes="120px"
                    unoptimized
                  />
                ) : null}
              </div>
              <div>
                <p className="text-base font-semibold text-[color:var(--ink)]">{candidate.displayName}</p>
                <p className="mt-1 text-sm text-[color:var(--muted)]">{candidate.location || "Location not provided"}</p>
                <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                  {candidate.dateLabel || "Historic American Buildings Survey"}
                </p>
              </div>
            </button>
          ))}
        </div>
      ) : null}

      {selectedImport ? (
        <div className="mt-5 rounded-[24px] border border-[color:var(--line)] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">Selected import</p>
              <h3 className="mt-2 text-xl font-semibold text-[color:var(--ink)]">{selectedImport.displayName}</h3>
            </div>
            <span className="rounded-full bg-[color:var(--paper)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
              {selectedImport.hasMeasuredDrawings ? "Measured drawings available" : "Documentation available"}
            </span>
          </div>

          <p className="mt-3 text-sm leading-6 text-[color:var(--muted)]">{selectedImport.summary}</p>

          {selectedImport.resources.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {selectedImport.resources.slice(0, 4).map((resource) => (
                <a
                  key={resource.url}
                  href={resource.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-[color:var(--line)] px-3 py-2 text-sm text-[color:var(--ink)] transition hover:border-[color:var(--accent)]"
                >
                  {resource.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
