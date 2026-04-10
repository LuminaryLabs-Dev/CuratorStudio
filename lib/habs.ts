import { ImportedHouseCandidate, ImportedHouseDetail } from "@/lib/types";

type LocSearchResponse = {
  results?: Array<{
    pk?: string;
    title?: string;
    created_published_date?: string;
    image?: {
      thumb?: string;
    };
    links?: {
      item?: string;
    };
  }>;
};

type LocItemResponse = {
  item?: {
    id?: string;
    title?: string;
    link?: string;
    date?: string;
    summary?: string | null;
    other_titles?: string | null;
    service_medium?: string | null;
    thumb_gallery?: string | null;
    medium_brief?: string | null;
    notes?: Array<{
      label?: string;
      note?: string;
    }>;
    place?: Array<{
      title?: string;
    }>;
    rights_information?: string | null;
  };
  resources?: Array<{
    note?: string | null;
    url?: string | null;
    small?: string | null;
  }>;
};

const HABS_SEARCH_URL = "https://www.loc.gov/pictures/search/";
const HABS_ITEM_URL = "https://www.loc.gov/pictures/collection/hh/item";

function splitTitleAndLocation(title: string) {
  const [displayName, ...rest] = title.split(",");

  return {
    displayName: displayName?.trim() || title,
    location: rest.join(",").trim(),
  };
}

function classifyResource(label: string) {
  const normalized = label.toLowerCase();

  if (normalized.includes("data pages")) {
    return "data-pages" as const;
  }
  if (normalized.includes("supplemental")) {
    return "supplemental-pages" as const;
  }
  if (normalized.includes("gallery")) {
    return "gallery" as const;
  }

  return "asset" as const;
}

function hasMeasuredDrawings(detail: LocItemResponse) {
  const mediumBrief = detail.item?.medium_brief?.toLowerCase() ?? "";
  const resourceLabels = (detail.resources ?? []).map((resource) => resource.note?.toLowerCase() ?? "");

  return (
    mediumBrief.includes("drawing") ||
    resourceLabels.some((label) => label.includes("drawing") || label.includes("sheet"))
  );
}

export async function searchHabs(query: string) {
  const url = new URL(HABS_SEARCH_URL);
  url.searchParams.set("co", "hh");
  url.searchParams.set("fo", "json");
  url.searchParams.set("q", query);

  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error("Unable to search HABS.");
  }

  const data = (await response.json()) as LocSearchResponse;

  return (data.results ?? [])
    .map((result) => {
      const title = result.title?.trim() ?? "";
      const { displayName, location } = splitTitleAndLocation(title);

      return {
        sourceType: "habs",
        sourceId: result.pk ?? "",
        title,
        displayName,
        location,
        dateLabel: result.created_published_date ?? "",
        thumbnailUrl: result.image?.thumb ?? "",
        detailUrl: result.links?.item ?? "",
      } satisfies ImportedHouseCandidate;
    })
    .filter((candidate) => candidate.sourceId && candidate.title && !candidate.sourceId.includes("."))
    .slice(0, 12);
}

export async function getHabsDetail(sourceId: string) {
  const url = new URL(`${HABS_ITEM_URL}/${encodeURIComponent(sourceId)}/`);
  url.searchParams.set("fo", "json");

  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error("Unable to load HABS record.");
  }

  const data = (await response.json()) as LocItemResponse;
  const title = data.item?.title?.trim() ?? "";
  const { displayName, location } = splitTitleAndLocation(title);
  const noteLines = (data.item?.notes ?? [])
    .map((note) => `${note.label ?? "Note"}: ${note.note ?? ""}`.trim())
    .filter(Boolean);
  const alternateNames = (data.item?.other_titles ?? "")
    .split("\n")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const resources = [
    {
      label: "Library of Congress record",
      url: data.item?.link ?? `${HABS_ITEM_URL}/${sourceId}/`,
      kind: "record" as const,
    },
    ...(data.resources ?? [])
      .filter((resource) => resource.url || resource.small)
      .map((resource) => ({
        label: resource.note?.trim() || "Resource",
        url: resource.url ?? resource.small ?? "",
        kind: classifyResource(resource.note?.trim() || ""),
      })),
  ].filter((resource) => resource.url);

  return {
    sourceType: "habs",
    sourceId,
    title,
    displayName,
    location:
      location ||
      (data.item?.place ?? [])
        .map((place) => place.title?.replace(/\s+--\s+/g, ", ").trim() ?? "")
        .filter(Boolean)
        .join(" / "),
    dateLabel: data.item?.date ?? "",
    thumbnailUrl: data.item?.thumb_gallery ?? data.item?.service_medium ?? "",
    detailUrl: data.item?.link ?? `${HABS_ITEM_URL}/${sourceId}/`,
    summary:
      data.item?.summary?.trim() ||
      noteLines.join(" ") ||
      "Imported from the Library of Congress HABS/HAER/HALS collection.",
    alternateNames,
    noteLines,
    hasMeasuredDrawings: hasMeasuredDrawings(data),
    resources,
  } satisfies ImportedHouseDetail;
}
