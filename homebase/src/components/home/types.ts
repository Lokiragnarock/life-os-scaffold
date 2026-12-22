import type { SprintTask } from "@/lib/data";
import type { CalEvent, QuestWindow } from "@/lib/quest-windows";

export type SubView = { id: string; title: string; done: boolean };

export type TaskView = {
  id: string;
  title: string;
  core: string | null;
  today: string | null;
  due: string | null;
  estMin: number | null;
  projectId: string | null;
  phaseId: string | null;
  done: boolean;
  subtasks: SubView[];
};

export type ProjectView = {
  id: string;
  slug: string;
  name: string;
  phases: { id: string; name: string; done: boolean }[];
  currentIdx: number;
  nextTitle: string | null;
  openCount: number;
};

export type ChipView = { id: string; title: string; due: string };

export type HomeData = {
  today: string;
  weekDays: string[];
  weekParam: string | null;
  month: string;
  gridDays: string[];
  eventDays: string[];
  overdueDays: string[];
  calendarConfigured: boolean;
  weekEvents: CalEvent[];
  weekChips: ChipView[];
  slEnabled: boolean;
  quests: Record<string, QuestWindow[]>;
  /** Null when the sprint flag is off. */
  sprint: SprintTask[] | null;
  tasks: TaskView[];
  doneToday: TaskView[];
  projects: ProjectView[];
};
