"use client";

import { useEffect, useRef, useState } from "react";
import type { TaskView } from "@/components/home/types";

const LABEL = "font-mono text-[11px] uppercase leading-4 tracking-[0.08em] text-muted";

function Field({
  label,
  value,
  placeholder,
  editable,
  display,
  onSave,
}: {
  label: string;
  value: string | null;
  placeholder: string;
  editable: boolean;
  display: string;
  onSave: (next: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  if (!editable && !value) return null;

  function commit() {
    if (draft === null) return;
    const next = draft.trim();
    setDraft(null);
    if (next !== (value ?? "")) onSave(next);
  }

  return (
    <div className="mb-4">
      <p className={LABEL}>{label}</p>
      {draft !== null ? (
        <textarea
          autoFocus
          rows={1}
          value={draft}
          aria-label={label}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.target.setSelectionRange(draft.length, draft.length)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Escape") {
              e.stopPropagation();
              setDraft(null);
            }
          }}
          className={`block w-full resize-none bg-transparent p-0 outline-none [field-sizing:content] ${display}`}
        />
      ) : (
        <p
          onClick={editable ? () => setDraft(value ?? "") : undefined}
          className={`${display} ${editable ? "cursor-text" : ""} ${value ? "" : "text-muted"}`}
        >
          {value || placeholder}
        </p>
      )}
    </div>
  );
}

export function MarginNote({
  task,
  meta,
  pinned,
  animKey,
  onSave,
}: {
  task: TaskView;
  meta: string;
  pinned: boolean;
  animKey: number;
  onSave: (field: "today" | "core", next: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || animKey === 0) return;
    el.classList.remove("note-in");
    void el.offsetWidth;
    el.classList.add("note-in");
  }, [animKey]);

  return (
    <div ref={root}>
      <Field
        key={`${task.id}-today`}
        label="Do now"
        value={task.today}
        placeholder="add the next step"
        editable={pinned}
        display="line-clamp-2 text-[22px] leading-7 text-ink"
        onSave={(v) => onSave("today", v)}
      />
      <Field
        key={`${task.id}-core`}
        label="Core"
        value={task.core}
        placeholder="add the core work"
        editable={pinned}
        display="text-[15px] leading-[22px] text-muted"
        onSave={(v) => onSave("core", v)}
      />
      {meta && <p className="font-mono text-[12px] leading-4 text-muted">{meta}</p>}
    </div>
  );
}
