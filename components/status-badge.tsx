"use client";

import { CompletionStatus } from "@/lib/types";

const STYLES: Record<CompletionStatus, string> = {
  complete: "border-[#7b9b83] bg-[#edf5ef] text-[#31533d]",
  in_progress: "border-[#d7b36d] bg-[#fff5df] text-[#825f18]",
  missing: "border-[#d8a39a] bg-[#fff0ed] text-[#8a3d30]",
};

const LABELS: Record<CompletionStatus, string> = {
  complete: "Complete",
  in_progress: "In progress",
  missing: "Missing",
};

export function StatusBadge({ status }: { status: CompletionStatus }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  );
}
