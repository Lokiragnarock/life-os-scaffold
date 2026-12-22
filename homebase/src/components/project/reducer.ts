import type { Task } from "@/db/schema";
import type { PhaseWithTasks, TaskNode } from "@/lib/data";

export type ProjectData = { phases: PhaseWithTasks[]; unphased: TaskNode[] };

export type Act =
  | { t: "toggle"; id: string; at: Date }
  | { t: "add"; task: Task }
  | { t: "phase"; id: string; at: Date | null };

function toggleNode(n: TaskNode, id: string, at: Date): TaskNode {
  if (n.id === id) return { ...n, doneAt: n.doneAt ? null : at };
  if (n.subtasks.some((s) => s.id === id)) {
    return {
      ...n,
      subtasks: n.subtasks.map((s) =>
        s.id === id ? { ...s, doneAt: s.doneAt ? null : at } : s,
      ),
    };
  }
  return n;
}

function addToList(list: TaskNode[], task: Task): TaskNode[] {
  if (task.parentId) {
    return list.map((n) =>
      n.id === task.parentId ? { ...n, subtasks: [...n.subtasks, task] } : n,
    );
  }
  return [...list, { ...task, subtasks: [] }];
}

export function reduce(state: ProjectData, a: Act): ProjectData {
  switch (a.t) {
    case "toggle":
      return {
        phases: state.phases.map((p) => ({
          ...p,
          tasks: p.tasks.map((n) => toggleNode(n, a.id, a.at)),
        })),
        unphased: state.unphased.map((n) => toggleNode(n, a.id, a.at)),
      };
    case "phase":
      return {
        ...state,
        phases: state.phases.map((p) =>
          p.id === a.id ? { ...p, doneAt: a.at } : p,
        ),
      };
    case "add": {
      const { task } = a;
      const inPhase = (p: PhaseWithTasks) =>
        task.parentId
          ? p.tasks.some((n) => n.id === task.parentId)
          : p.id === task.phaseId;
      const known = state.phases.some(inPhase);
      return {
        phases: state.phases.map((p) =>
          inPhase(p) ? { ...p, tasks: addToList(p.tasks, task) } : p,
        ),
        unphased: known ? state.unphased : addToList(state.unphased, task),
      };
    }
  }
}
