"use client";

import { TaskList } from "@/components/tasks/TaskList";
import { WeekGrid } from "./WeekGrid";
import type { HomeData } from "./types";

export function ExecutionView({ data }: { data: HomeData }) {
  return (
    <>
      <section
        aria-label="Task list"
        className="mt-8 min-h-[calc(100dvh-36px-48px-63px-32px)]"
      >
        <TaskList
          note
          tasks={data.tasks}
          doneToday={data.doneToday}
          projects={data.projects}
          today={data.today}
        />
      </section>
      <WeekGrid data={data} />
    </>
  );
}
