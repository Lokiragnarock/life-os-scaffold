import type { ProjectSummary, TaskNode } from "@/lib/data";
import type { ProjectView, TaskView } from "./types";

export function toTaskView(t: TaskNode): TaskView {
  return {
    id: t.id,
    title: t.title,
    core: t.core,
    today: t.today,
    due: t.due,
    estMin: t.estMin,
    projectId: t.projectId,
    phaseId: t.phaseId,
    done: !!t.doneAt,
    subtasks: t.subtasks.map((s) => ({ id: s.id, title: s.title, done: !!s.doneAt })),
  };
}

export function toProjectView(p: ProjectSummary): ProjectView {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    phases: p.phases.map((ph) => ({ id: ph.id, name: ph.name, done: !!ph.doneAt })),
    currentIdx: p.currentPhase ? p.phases.findIndex((ph) => ph.id === p.currentPhase!.id) : -1,
    nextTitle: p.nextTask?.title ?? null,
    openCount: p.openCount,
  };
}
