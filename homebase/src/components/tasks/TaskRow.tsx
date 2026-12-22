"use client";

import { dueLabel, isOverdue } from "@/lib/dates";
import type { TaskView } from "@/components/home/types";
import { Check } from "./Check";
import { SubtaskList } from "./SubtaskList";

export type RowProps = {
  task: TaskView;
  done: boolean;
  leaving: boolean;
  today: string;
  compact: boolean;
  expanded: boolean;
  instant: boolean;
  active: boolean;
  addingSub: boolean;
  registerRow: (id: string, el: HTMLElement | null) => void;
  onTick: () => void;
  onEnter: () => void;
  onPin: () => void;
  onExpand: () => void;
  onToggleSub: (id: string) => void;
  onAddSubOpen: () => void;
  onAddSubClose: () => void;
  onAddSub: (title: string) => void;
};

export function TaskRow(p: RowProps) {
  const { task } = p;
  const subDone = task.subtasks.filter((s) => s.done).length;
  const overdue = isOverdue(task.due, p.today) && !p.done;

  return (
    <li
      className={`row ${p.compact ? "" : "-ml-3 w-[652px]"}`}
      data-leaving={p.leaving}
      data-task={task.id}
    >
      <div className={`min-h-0 overflow-hidden ${p.compact ? "" : "pl-3"}`}>
        <div className="border-b border-line">
          <div
            ref={(el) => p.registerRow(task.id, el)}
            onPointerEnter={(e) => {
              if (!p.compact && e.pointerType === "mouse") p.onEnter();
            }}
            className={`relative flex items-start gap-4 ${p.compact ? "py-[9px]" : "py-[13px]"} ${
              p.compact ? `hover-fill -mx-2 px-2 ${p.active ? "bg-hover" : ""}` : ""
            }`}
          >
            {!p.compact && (
              <span
                aria-hidden
                className="bar absolute -left-3 top-0 h-full w-[2px] bg-ink"
                data-on={p.active}
              />
            )}
            <span className="mt-[5px] flex">
              <Check
                size={16}
                done={p.done}
                title={task.title}
                disabled={task.id.startsWith("tmp-")}
                onToggle={p.onTick}
              />
            </span>
            <div
              onClick={p.compact ? undefined : p.onPin}
              className={`min-w-0 flex-1 ${
                p.compact ? "text-[15px] leading-[26px]" : "text-[17px] leading-[26px]"
              } ${p.done ? "text-muted line-through" : ""}`}
            >
              {task.title}
            </div>
            {task.subtasks.length > 0 && (
              <button
                type="button"
                onClick={p.onExpand}
                aria-expanded={p.expanded}
                aria-label={`${subDone} of ${task.subtasks.length} subtasks done, ${
                  p.expanded ? "collapse" : "expand"
                }`}
                className="hover-ink press font-mono text-[13px] leading-[26px] text-muted"
              >
                [{subDone}/{task.subtasks.length}]
              </button>
            )}
            <span
              className={`w-[72px] text-right font-mono text-[13px] leading-[26px] ${
                overdue ? "text-neg" : "text-muted"
              }`}
            >
              {task.due ? dueLabel(task.due, p.today) : ""}
            </span>
          </div>
          <SubtaskList
            parentTitle={task.title}
            subtasks={task.subtasks}
            open={p.expanded}
            instant={p.instant}
            adding={p.addingSub}
            onToggle={p.onToggleSub}
            onAddOpen={p.onAddSubOpen}
            onAddClose={p.onAddSubClose}
            onAdd={p.onAddSub}
          />
        </div>
      </div>
    </li>
  );
}
