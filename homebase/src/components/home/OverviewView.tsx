"use client";

import { TaskList } from "@/components/tasks/TaskList";
import { MonthGrid } from "./MonthGrid";
import { SideQuests } from "./SideQuests";
import { Sprint } from "./Sprint";
import { WeekList } from "./WeekList";
import type { HomeData } from "./types";

export function OverviewView({ data }: { data: HomeData }) {
  return (
    <>
      {data.sprint ? <Sprint tasks={data.sprint} /> : null}
      <div className="mt-8 grid grid-cols-12">
        <section aria-label="Task list" className="col-span-5 pr-8">
          <details open className="group">
            <summary className="mb-4 flex cursor-pointer list-none items-baseline gap-2 [&::-webkit-details-marker]:hidden">
              <span className="text-[22px] leading-7 font-medium">Tasks</span>
              <span aria-hidden className="font-mono text-[12px] text-muted group-open:hidden">
                show
              </span>
              <span aria-hidden className="hidden font-mono text-[12px] text-muted group-open:inline">
                hide
              </span>
            </summary>
            <TaskList compact tasks={data.tasks} doneToday={data.doneToday} today={data.today} />
          </details>
        </section>
        <WeekList data={data} />
      </div>
      {data.slEnabled ? <SideQuests projects={data.projects} /> : null}
      <MonthGrid data={data} />
    </>
  );
}
