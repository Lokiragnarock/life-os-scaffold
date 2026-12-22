"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import type { BlockDetail } from "@/lib/types";
import { abandonBlock, completeBlock } from "./actions";

function formatClock(totalSeconds: number): string {
  const sign = totalSeconds < 0 ? "-" : "";
  const abs = Math.abs(totalSeconds);
  const minutes = Math.floor(abs / 60);
  const seconds = abs % 60;
  return `${sign}${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

const TYPE_LABEL: Record<string, string> = {
  topic: "Topic Test",
  section: "Section Test",
  mock: "Branch Mock",
};

export function BlockExecution({ block }: { block: BlockDetail }) {
  const [checked, setChecked] = useState<Set<string>>(
    () => new Set(block.topics.filter((t) => t.covered).map((t) => t.id))
  );
  const [remaining, setRemaining] = useState(() => {
    const startedAt = block.started_at ? new Date(block.started_at).getTime() : Date.now();
    const elapsed = Math.floor((Date.now() - startedAt) / 1000);
    return block.duration_min * 60 - elapsed;
  });
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const startedAt = block.started_at ? new Date(block.started_at).getTime() : Date.now();
    const tick = () => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setRemaining(block.duration_min * 60 - elapsed);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [block.started_at, block.duration_min]);

  const overtime = remaining < 0;
  const progressPct = useMemo(() => {
    const total = block.duration_min * 60;
    return Math.min(100, Math.max(0, ((total - remaining) / total) * 100));
  }, [remaining, block.duration_min]);

  const title = block.label || `${TYPE_LABEL[block.type] ?? "Test"} — ${block.subject.code}`;

  function toggleTopic(topicId: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) next.delete(topicId);
      else next.add(topicId);
      return next;
    });
  }

  function handleAbandon() {
    startTransition(() => {
      abandonBlock(block.id);
    });
  }

  function handleComplete() {
    startTransition(() => {
      completeBlock(block.id, Array.from(checked));
    });
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-[1000px] mx-auto px-10 py-10 pb-28 flex flex-col gap-6">
        <header>
          <nav className="mb-2">
            <ol className="flex items-center gap-2 text-xs font-label uppercase tracking-widest text-primary">
              <li>
                <Link href="/" className="hover:underline">
                  Dashboard
                </Link>
              </li>
              <li className="text-on-surface-variant">/</li>
              <li>{block.subject.code}</li>
              <li className="text-on-surface-variant">/</li>
              <li className="text-on-surface-variant">CIA {block.branch.cia_number}</li>
            </ol>
          </nav>
          <h1 className="text-4xl font-bold font-heading text-on-surface mb-1 tracking-tight">{title}</h1>
          <p className="font-body text-on-surface-variant">
            {block.subject.code} · {block.subject.name} · CIA {block.branch.cia_number} · {block.duration_min} minutes
          </p>
        </header>

        <section className="bg-surface-container-lowest border border-surface-variant rounded-lg p-10 flex flex-col items-center justify-center relative overflow-hidden">
          <div className="mb-4">
            <span
              className={`font-label text-xs uppercase tracking-widest px-3 py-1 rounded-full ${
                overtime ? "bg-danger/10 text-danger" : "bg-surface-container text-on-surface-variant"
              }`}
            >
              {overtime ? "Overtime" : "In progress"}
            </span>
          </div>
          <div
            className={`text-[96px] leading-none font-bold tabular-nums mb-6 font-label ${
              overtime ? "text-danger" : "text-on-surface"
            }`}
          >
            {formatClock(remaining)}
          </div>
          <div className="w-full max-w-md bg-surface-container-high h-1 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${overtime ? "bg-danger" : "bg-primary"}`}
              style={{ width: `${overtime ? 100 : progressPct}%` }}
            />
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="bg-surface-container-lowest border border-surface-variant rounded-lg p-4">
            <h2 className="font-label text-xs text-on-surface-variant uppercase tracking-widest mb-3 px-2">
              Topics in this block
            </h2>
            <ul className="flex flex-col gap-1">
              {block.topics.length === 0 && (
                <li className="px-2 py-2 text-sm font-body text-on-surface-variant">No topics linked.</li>
              )}
              {block.topics.map((topic) => {
                const isChecked = checked.has(topic.id);
                return (
                  <li key={topic.id}>
                    <button
                      type="button"
                      onClick={() => toggleTopic(topic.id)}
                      className="w-full flex items-center justify-between p-2 hover:bg-surface-container-low rounded-md transition-colors"
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`material-symbols-outlined text-[20px] ${
                            isChecked ? "text-success" : "text-on-surface-variant"
                          }`}
                        >
                          {isChecked ? "check_box" : "check_box_outline_blank"}
                        </span>
                        <span
                          className={`font-body text-sm ${
                            isChecked ? "line-through text-on-surface-variant" : "text-on-surface"
                          }`}
                        >
                          {topic.name}
                        </span>
                      </span>
                      <span className="font-label text-xs text-on-surface-variant uppercase">
                        {topic.bar_count} bars
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="bg-surface-container-lowest border border-surface-variant rounded-lg p-4">
            <h2 className="font-label text-xs text-on-surface-variant uppercase tracking-widest mb-3 px-2">
              Worksheets
            </h2>
            <div className="flex flex-col gap-2">
              {block.worksheets.length === 0 && (
                <p className="px-2 py-2 text-sm font-body text-on-surface-variant">No worksheets registered.</p>
              )}
              {block.worksheets.map((sheet) => (
                <a
                  key={sheet.id}
                  href={sheet.location}
                  target="_blank"
                  rel="noreferrer"
                  className="flex flex-col p-3 border border-surface-variant rounded-md hover:border-primary/30 hover:bg-primary-tint/10 transition-all group"
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-label text-sm text-on-surface">{sheet.label}</span>
                    <span className="material-symbols-outlined text-on-surface-variant text-[16px] group-hover:text-primary transition-colors">
                      open_in_new
                    </span>
                  </div>
                  <span className="font-label text-xs text-on-surface-variant truncate">{sheet.location}</span>
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>

      <footer className="fixed bottom-0 right-0 left-60 bg-surface-container-lowest border-t border-surface-variant p-4 px-10 flex items-center justify-between z-30">
        <button
          type="button"
          onClick={handleAbandon}
          disabled={isPending}
          className="font-label text-sm text-danger hover:bg-danger/10 px-4 py-2 rounded transition-colors disabled:opacity-50"
        >
          Abandon block
        </button>
        <span className="font-label text-xs text-on-surface-variant hidden md:block">
          Completing marks checked topics as covered
        </span>
        <button
          type="button"
          onClick={handleComplete}
          disabled={isPending}
          className="bg-primary text-on-primary font-label text-sm px-6 py-2.5 rounded hover:opacity-90 transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          Complete block
          <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
        </button>
      </footer>
    </div>
  );
}
