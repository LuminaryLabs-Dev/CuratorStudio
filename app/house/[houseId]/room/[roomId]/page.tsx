import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRoomPageData } from "@/lib/db";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ houseId: string; roomId: string }>;
}) {
  const { houseId, roomId } = await params;
  const data = getRoomPageData(houseId, roomId);

  if (!data) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#fcf7f0,#efe4d3)] px-4 py-8 text-[color:var(--ink)] sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/"
          className="inline-flex rounded-full border border-[color:var(--line)] bg-white/80 px-4 py-2 text-sm font-semibold text-[color:var(--ink)]"
        >
          Back to dashboard
        </Link>

        <section className="mt-4 overflow-hidden rounded-[32px] border border-[color:var(--line)] bg-[linear-gradient(135deg,rgba(111,46,42,0.96),rgba(34,59,52,0.96))] text-white">
          {data.room.room_meta.heroImageUrl ? (
            <div className="relative h-72 w-full">
              <Image
                src={data.room.room_meta.heroImageUrl}
                alt={data.room.name}
                fill
                className="object-cover opacity-60"
                sizes="(max-width: 768px) 100vw, 900px"
                unoptimized
              />
            </div>
          ) : null}
          <div className="p-8">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-white/70">{data.house.name}</p>
              {data.room.room_type ? (
                <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-white/78">
                  {data.room.room_type}
                </span>
              ) : null}
              {data.room.room_meta.periodLabel ? (
                <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-white/78">
                  {data.room.room_meta.periodLabel}
                </span>
              ) : null}
            </div>
            <h1 className="mt-3 text-5xl font-semibold">{data.room.name}</h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-white/78">
              {data.room.description || "Add a room description in the dashboard to complete this visitor page."}
            </p>
          </div>
        </section>

        <section className="mt-6 space-y-6">
          {(data.room.room_meta.visitorHighlights.length > 0 || data.room.room_meta.accessibilityNotes) && (
            <article className="rounded-[28px] border border-[color:var(--line)] bg-white/86 p-6 shadow-[0_22px_60px_rgba(85,53,30,0.08)]">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">
                    Visitor Highlights
                  </p>
                  <div className="mt-4 space-y-3">
                    {(data.room.room_meta.visitorHighlights.length > 0
                      ? data.room.room_meta.visitorHighlights
                      : ["Add visitor highlights in the dashboard to complete this section."]
                    ).map((highlight) => (
                      <div key={highlight} className="rounded-2xl bg-[color:var(--paper)] p-4 text-sm leading-7 text-[color:var(--ink)]">
                        {highlight}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">
                    Accessibility Notes
                  </p>
                  <div className="mt-4 rounded-2xl bg-[color:var(--paper)] p-4 text-sm leading-7 text-[color:var(--ink)]">
                    {data.room.room_meta.accessibilityNotes || "Accessibility notes will appear here when added."}
                  </div>
                </div>
              </div>
            </article>
          )}

          {data.room.roomArtifacts.length > 0 && (
            <article className="rounded-[28px] border border-[color:var(--line)] bg-white/86 p-6 shadow-[0_22px_60px_rgba(85,53,30,0.08)]">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">
                Room Artifacts
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {data.room.roomArtifacts.map((object) => (
                  <div
                    key={object.id}
                    className="overflow-hidden rounded-[24px] border border-[color:var(--line)] bg-[color:var(--paper)]"
                  >
                    {object.image_url ? (
                      <div className="relative h-52 w-full">
                        <Image
                          src={object.image_url}
                          alt={object.title}
                          fill
                          className="object-cover"
                          sizes="(max-width: 768px) 100vw, 400px"
                          unoptimized
                        />
                      </div>
                    ) : null}
                    <div className="p-4">
                      <h3 className="text-xl font-semibold text-[color:var(--ink)]">{object.title}</h3>
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{object.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          )}

          {data.room.stories.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-[color:var(--line)] bg-white/80 p-6 text-sm text-[color:var(--muted)]">
              No stories have been added to this room yet.
            </div>
          ) : (
            data.room.stories.map((story) => (
              <article
                key={story.id}
                className="rounded-[28px] border border-[color:var(--line)] bg-white/86 p-6 shadow-[0_22px_60px_rgba(85,53,30,0.08)]"
              >
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">
                  Story
                </p>
                <h2 className="mt-2 text-3xl font-semibold text-[color:var(--ink)]">{story.title}</h2>
                <p className="mt-4 text-base leading-8 text-[color:var(--muted)]">
                  {story.narrative || "Add a story summary in the dashboard to complete this section."}
                </p>

                <div className="mt-6 grid gap-4">
                  {Object.entries(story.prompt_data).map(([prompt, response]) => (
                    <div key={prompt} className="rounded-2xl bg-[color:var(--paper)] p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
                        {prompt}
                      </p>
                      <p className="mt-2 text-sm leading-7 text-[color:var(--ink)]">
                        {response || "No note added yet."}
                      </p>
                    </div>
                  ))}
                </div>

                {story.objects.length > 0 && (
                  <div className="mt-6">
                    <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">
                      Story Artifacts
                    </p>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {story.objects.map((object) => (
                        <div
                          key={object.id}
                          className="overflow-hidden rounded-[24px] border border-[color:var(--line)] bg-[color:var(--paper)]"
                        >
                          <div className="relative h-52 w-full">
                            <Image
                              src={object.image_url}
                              alt={object.title}
                              fill
                              className="object-cover"
                              sizes="(max-width: 768px) 100vw, 400px"
                              unoptimized
                            />
                          </div>
                          <div className="p-4">
                            <h3 className="text-xl font-semibold text-[color:var(--ink)]">{object.title}</h3>
                            <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                              {object.description}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
