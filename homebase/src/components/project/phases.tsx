"use client";

import { useState } from "react";
import type { PhaseWithTasks, TaskNode } from "@/lib/data";
import { AddInline } from "./add-inline";
import { useCtl } from "./ctx";
import { TaskRow } from "./task-row";

const LABEL =
  "font-mono text-[11px] leading-4 tracking-[0.08em] text-muted uppercase";

function firstWithOpenSubs(tasks: TaskNode[]): string | null {
  const t = tasks.find((n) => !n.doneAt && n.subtasks.some((s) => !s.doneAt));
  return t ? t.id : null;
}

export function Phases({
  phases,
  unphased,
}: {
  phases: PhaseWithTasks[];
  unphased: TaskNode[];
}) {
  const { create, setPhaseDone } = useCtl();
  const [over, setOver] = useState<Record<string, boolean>>({});
  const current = phases.find((p) => !p.doneAt) ?? null;
  const pickOpen = firstWithOpenSubs(current ? current.tasks : []);

  return (
    <section>
      <h2 className={LABEL}>Phases</h2>
      {phases.length === 0 && (
        <p className="mt-3 text-[15px] leading-[22px] text-muted">No phases yet.</p>
      )}
      <ol className="mt-2">
        {phases.map((p, i) => {
          const isCurrent = current?.id === p.id;
          const isDone = !!p.doneAt;
          const expanded = over[p.id] ?? isCurrent;
          return (
            <li key={p.id}>
              <div className="group/phase flex items-baseline gap-3 py-2">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOver((o) => ({ ...o, [p.id]: !expanded }))}
                  className="hb-press flex min-w-0 flex-1 items-baseline gap-3 text-left"
                >
                  <span className="font-mono text-[13px] text-muted">[{i + 1}]</span>
                  <span
                    className={
                      isDone
                        ? "text-muted line-through"
                        : isCurrent
                          ? "font-medium text-ink"
                          : "text-ink"
                    }
                  >
                    {p.name}
                  </span>
                </button>
                {isCurrent && (
                  <button
                    type="button"
                    onClick={() => setPhaseDone(p.id, true)}
                    className="hb-press shrink-0 font-mono text-[12px] text-muted hover:text-ink"
                  >
                    complete phase
                  </button>
                )}
                {isDone && (
                  <button
                    type="button"
                    onClick={() => setPhaseDone(p.id, false)}
                    className="hb-press shrink-0 font-mono text-[12px] text-muted opacity-0 group-focus-within/phase:opacity-100 group-hover/phase:opacity-100 hover:text-ink focus-visible:opacity-100"
                  >
                    reopen
                  </button>
                )}
              </div>
              {expanded && (
                <div className="pb-3 pl-[34px]">
                  <div className="border-t border-line">
                    {p.tasks.map((t) => (
                      <TaskRow
                        key={t.id}
                        task={t}
                        phaseId={p.id}
                        keepDone={isDone}
                        defaultOpen={isCurrent && pickOpen === t.id}
                      />
                    ))}
                  </div>
                  {!isDone && (
                    <AddInline
                      label="+ add task"
                      placeholder="task"
                      size="base"
                      onSubmit={(title) => create({ title, phaseId: p.id })}
                    />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {unphased.some((t) => !t.doneAt) && (
        <div className="mt-6">
          <h2 className={LABEL}>Unphased</h2>
          <div className="mt-2 border-t border-line">
            {unphased.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                phaseId={null}
                keepDone={false}
                defaultOpen={false}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
