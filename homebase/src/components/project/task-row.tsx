"use client";

import { useEffect, useState } from "react";
import type { Task } from "@/db/schema";
import type { TaskNode } from "@/lib/data";
import { dueLabel, isOverdue } from "@/lib/dates";
import { AddInline } from "./add-inline";
import { useCtl } from "./ctx";

function Check({
  done,
  size,
  label,
  disabled,
  onClick,
}: {
  done: boolean;
  size: number;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{ width: size, height: size }}
      className={`hb-press relative grid shrink-0 place-items-center rounded-[2px] border border-ink before:absolute before:-inset-[6px] before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
        done ? "bg-ink" : "bg-transparent"
      }`}
    >
      {done && (
        <svg viewBox="0 0 10 10" width={size - 5} height={size - 5} aria-hidden>
          <path
            d="M1.8 5.2 4 7.3 8.2 2.8"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </svg>
      )}
    </button>
  );
}

function SubRow({ task }: { task: Task }) {
  const { toggle } = useCtl();
  const done = !!task.doneAt;
  return (
    <div className="flex items-start gap-3 py-[7px]">
      <span className="mt-[4px] flex">
        <Check
          done={done}
          size={14}
          label={`${done ? "Reopen" : "Complete"} ${task.title}`}
          disabled={task.id.startsWith("tmp-")}
          onClick={() => toggle(task.id)}
        />
      </span>
      <span
        className={`text-[14px] leading-[22px] ${done ? "text-muted line-through" : "text-ink"}`}
      >
        {task.title}
      </span>
    </div>
  );
}

type Stage = "show" | "leaving" | "gone";

export function TaskRow({
  task,
  phaseId,
  keepDone,
  defaultOpen,
}: {
  task: TaskNode;
  phaseId: string | null;
  keepDone: boolean;
  defaultOpen: boolean;
}) {
  const { toggle, create, today } = useCtl();
  const done = !!task.doneAt;
  const [prevDone, setPrevDone] = useState(done);
  const [stage, setStage] = useState<Stage>(done && !keepDone ? "gone" : "show");
  const [open, setOpen] = useState(defaultOpen);
  const [animate, setAnimate] = useState(false);
  const [adding, setAdding] = useState(false);

  if (done !== prevDone) {
    setPrevDone(done);
    if (!done) setStage("show");
  }

  useEffect(() => {
    if (keepDone || !done || stage !== "show") return;
    const t = setTimeout(() => setStage("leaving"), 600);
    return () => clearTimeout(t);
  }, [done, stage, keepDone]);

  useEffect(() => {
    if (stage !== "leaving") return;
    const t = setTimeout(() => setStage("gone"), 200);
    return () => clearTimeout(t);
  }, [stage]);

  if (stage === "gone") return null;

  const subs = task.subtasks;
  const doneSubs = subs.filter((s) => s.doneAt).length;
  const pending = task.id.startsWith("tmp-");
  const leaving = stage === "leaving";

  const toggleOpen = (e: React.MouseEvent) => {
    setAnimate(e.detail !== 0);
    setOpen((o) => !o);
  };

  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-opacity ${
        leaving ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"
      }`}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="group/row relative border-b border-line pl-3">
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 left-0 w-[2px] bg-ink opacity-0 transition-opacity duration-100 group-hover/row:opacity-100"
          />
          <div className="flex items-start gap-3 py-[9px]">
            <span className="mt-[5px] flex">
              <Check
                done={done}
                size={16}
                label={`${done ? "Reopen" : "Complete"} ${task.title}`}
                disabled={pending}
                onClick={() => toggle(task.id)}
              />
            </span>
            <span
              className={`min-w-0 flex-1 text-[17px] leading-[26px] ${
                done ? "text-muted line-through" : "text-ink"
              } ${pending ? "opacity-60" : ""}`}
            >
              {task.title}
            </span>
            <span className="flex shrink-0 items-baseline gap-3 pt-[3px] font-mono text-[13px] leading-5">
              {!open && !done && !pending && (
                <button
                  type="button"
                  onClick={(e) => {
                    toggleOpen(e);
                    setAdding(true);
                  }}
                  className="hb-press text-muted opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 hover:text-ink focus-visible:opacity-100"
                >
                  + sub
                </button>
              )}
              {subs.length > 0 && (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-label={`${doneSubs} of ${subs.length} subtasks done`}
                  onClick={toggleOpen}
                  className="hb-press text-muted hover:text-ink"
                >
                  [{doneSubs}/{subs.length}]
                </button>
              )}
              {task.due && !done && (
                <span
                  className={isOverdue(task.due, today) ? "text-neg" : "text-muted"}
                >
                  {dueLabel(task.due, today)}
                </span>
              )}
            </span>
          </div>
          <div
            className={`grid ${
              animate
                ? "transition-[grid-template-rows,opacity] duration-[180ms] ease-out motion-reduce:transition-opacity"
                : ""
            } ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            inert={!open}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="ml-7 pb-2">
                {subs.map((s) => (
                  <SubRow key={s.id} task={s} />
                ))}
                {!done && !pending && (
                  <AddInline
                    label="+ subtask"
                    placeholder="subtask"
                    size="small"
                    forceOpen={adding}
                    onClose={() => setAdding(false)}
                    onSubmit={(title) =>
                      create({ title, parentId: task.id, phaseId })
                    }
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
