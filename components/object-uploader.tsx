"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import { Story } from "@/lib/types";

type ObjectUploaderProps = {
  story: Story | null;
  onUpload: (formData: FormData) => Promise<void>;
};

export function ObjectUploader({ story, onUpload }: ObjectUploaderProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!story || !file || !title.trim() || !description.trim()) {
      return;
    }

    const formData = new FormData();
    formData.set("title", title.trim());
    formData.set("description", description.trim());
    formData.set("image", file);
    formData.set("storyId", story.id);

    await onUpload(formData);

    setTitle("");
    setDescription("");
    setFile(null);
  };

  return (
    <section id="objects" className="rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--accent)]">
            Step 3
          </p>
          <h3 className="mt-2 text-2xl font-semibold text-[color:var(--ink)]">Object Management</h3>
        </div>
      </div>

      {!story ? (
        <p className="mt-4 text-sm text-[color:var(--muted)]">
          Choose a story first so new objects have somewhere to attach.
        </p>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-[360px,1fr]">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Object title</span>
              <input
                className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Silver teapot"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Description</span>
              <textarea
                className="min-h-28 w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="A short visitor-friendly label."
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[color:var(--ink)]">Upload image</span>
              <input
                type="file"
                accept="image/*"
                className="w-full rounded-2xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)]"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </label>

            <button
              type="submit"
              className="rounded-full bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={!story || !file || !title.trim() || !description.trim()}
            >
              Upload and attach
            </button>
          </form>

          <div>
            <p className="text-sm font-medium text-[color:var(--ink)]">Attached to this story</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {story.objects.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[color:var(--line)] bg-white px-4 py-5 text-sm text-[color:var(--muted)]">
                  Upload the first object for this story.
                </div>
              ) : (
                story.objects.map((object) => (
                  <article
                    key={object.id}
                    className="overflow-hidden rounded-[24px] border border-[color:var(--line)] bg-white"
                  >
                    <div className="relative h-44 w-full bg-[color:var(--accent-soft)]">
                      <Image
                        src={object.image_url}
                        alt={object.title}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 320px"
                        unoptimized
                      />
                    </div>
                    <div className="p-4">
                      <h4 className="text-base font-semibold text-[color:var(--ink)]">{object.title}</h4>
                      <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">{object.description}</p>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

