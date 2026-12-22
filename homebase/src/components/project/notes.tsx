"use client";

import type { Note } from "@/db/schema";
import { noteStamp } from "./format";

export function Notes({
  notes,
  onAdd,
}: {
  notes: Note[];
  onAdd: (body: string) => void;
}) {
  return (
    <section>
      <h2 className="font-mono text-[11px] leading-4 tracking-[0.08em] text-muted uppercase">
        Running notes
      </h2>
      <form
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          const input = e.currentTarget.elements.namedItem(
            "note",
          ) as HTMLInputElement;
          const v = input.value.trim();
          if (!v) return;
          onAdd(v);
          input.value = "";
        }}
      >
        <input
          name="note"
          type="text"
          autoComplete="off"
          aria-label="Add a note"
          placeholder="add a note"
          className="block w-full rounded-[2px] border border-line bg-surface px-3 py-2 text-[15px] leading-[22px] text-ink outline-none transition-colors duration-100 placeholder:text-muted focus:border-ink"
        />
      </form>
      <ul className="mt-5 space-y-5">
        {notes.map((n) => (
          <li key={n.id}>
            <p className="font-mono text-[12px] leading-4 text-muted">
              {noteStamp(n.createdAt)}
            </p>
            <p className="mt-1 text-[15px] leading-[22px] whitespace-pre-wrap text-ink">
              {n.body}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
