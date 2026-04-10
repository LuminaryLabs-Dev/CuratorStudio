"use client";

import Image from "next/image";
import Link from "next/link";
import { Room } from "@/lib/types";

type QRCodeDisplayProps = {
  houseId: string;
  rooms: Room[];
};

export function QRCodeDisplay({ houseId, rooms }: QRCodeDisplayProps) {
  return (
    <section id="outputs" className="rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">QR Preview</p>
          <h3 className="mt-2 text-2xl font-semibold text-[color:var(--ink)]">Public room pages and QR codes</h3>
        </div>
      </div>

      <p className="mt-3 text-sm leading-6 text-[color:var(--muted)]">
        Every room keeps its existing public URL and matching mobile QR code.
      </p>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rooms.map((room) => (
          <article
            key={room.id}
            className="rounded-[24px] border border-[color:var(--line)] bg-white p-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="text-lg font-semibold text-[color:var(--ink)]">{room.name}</h4>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  {room.description || "Add a room description to strengthen the mobile page."}
                </p>
              </div>
              <Image
                src={`/api/qr/${room.id}`}
                alt={`QR code for ${room.name}`}
                width={96}
                height={96}
                className="h-24 w-24 rounded-2xl border border-[color:var(--line)] bg-[color:var(--paper)] p-2"
                unoptimized
              />
            </div>
            <Link
              href={`/house/${houseId}/room/${room.id}`}
              target="_blank"
              className="mt-4 inline-flex rounded-full border border-[color:var(--line)] px-4 py-2 text-sm font-semibold text-[color:var(--ink)] transition hover:border-[color:var(--accent)]"
            >
              Preview room page
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
