"use client";

type PDFExportButtonsProps = {
  houseId: string;
};

export function PDFExportButtons({ houseId }: PDFExportButtonsProps) {
  return (
    <section className="rounded-[28px] border border-[color:var(--line)] bg-[linear-gradient(180deg,rgba(111,46,42,0.94),rgba(58,89,71,0.96))] p-6 text-white">
      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-white/72">Exports</p>
      <h3 className="mt-2 text-3xl font-semibold">Download shareable outputs</h3>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-white/78">
        Export the docent guide and printable labels whenever you need them. Completion status is advisory and never blocks downloads.
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        <a
          href={`/api/pdf/docent/${houseId}`}
          className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-[color:var(--accent)] transition hover:bg-[color:var(--paper)]"
        >
          Download Docent Guide
        </a>
        <a
          href={`/api/pdf/labels/${houseId}`}
          className="rounded-full border border-white/35 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
        >
          Download Labels
        </a>
      </div>
    </section>
  );
}
