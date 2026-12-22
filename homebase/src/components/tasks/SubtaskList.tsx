"use client";

import type { SubView } from "@/components/home/types";
import { AddTask } from "./AddTask";
import { Check } from "./Check";

export function SubtaskList({
  parentTitle,
  subtasks,
  open,
  instant,
  adding,
  onToggle,
  onAddOpen,
  onAddClose,
  onAdd,
}: {
  parentTitle: string;
  subtasks: SubView[];
  open: boolean;
  instant: boolean;
  adding: boolean;
  onToggle: (id: string) => void;
  onAddOpen: () => void;
  onAddClose: () => void;
  onAdd: (title: string) => void;
}) {
  return (
    <div className="expander" data-open={open} data-instant={instant} inert={!open}>
      <div className="min-h-0 overflow-hidden">
        <ul aria-label={`Subtasks of ${parentTitle}`} className="pl-7">
          {subtasks.map((s) => (
            <li key={s.id} className="flex items-start gap-3 py-[5px]">
              <span className="mt-[4px] flex">
                <Check
                  size={14}
                  done={s.done}
                  title={s.title}
                  disabled={s.id.startsWith("tmp-")}
                  onToggle={() => onToggle(s.id)}
                />
              </span>
              <span
                className={`text-[14px] leading-[22px] ${s.done ? "text-muted line-through" : ""}`}
              >
                {s.title}
              </span>
            </li>
          ))}
        </ul>
        <div className="pb-2 pl-7">
          <AddTask
            small
            label="+ subtask"
            placeholder="subtask"
            open={adding}
            onOpen={onAddOpen}
            onClose={onAddClose}
            onSubmit={onAdd}
          />
        </div>
      </div>
    </div>
  );
}
