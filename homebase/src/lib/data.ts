import "server-only";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";
import {
  type MathAttempt,
  type MathLog,
  type Note,
  type Phase,
  type Project,
  type Task,
  mathAttempts,
  mathLog,
  notes,
  phases,
  projects,
  tasks,
} from "@/db/schema";
import { todayIST } from "@/lib/dates";

export type TaskNode = Task & { subtasks: Task[] };
export type PhaseWithTasks = Phase & { tasks: TaskNode[] };
export type ProjectSummary = Project & {
  phases: Phase[];
  currentPhase: Phase | null;
  nextTask: TaskNode | null;
  openCount: number;
};
export type ProjectDetail = {
  project: Project;
  phases: PhaseWithTasks[];
  unphased: TaskNode[];
  notes: Note[];
};

const taskOrder = [
  sql`${tasks.due} asc nulls last`,
  asc(tasks.sort),
  asc(tasks.createdAt),
];

async function withSubtasks(parents: Task[]): Promise<TaskNode[]> {
  if (parents.length === 0) return [];
  const subs = await db
    .select()
    .from(tasks)
    .where(
      inArray(
        tasks.parentId,
        parents.map((p) => p.id),
      ),
    )
    .orderBy(asc(tasks.sort), asc(tasks.createdAt));
  const byParent = new Map<string, Task[]>();
  for (const s of subs) {
    const list = byParent.get(s.parentId!) ?? [];
    list.push(s);
    byParent.set(s.parentId!, list);
  }
  return parents.map((p) => ({ ...p, subtasks: byParent.get(p.id) ?? [] }));
}

export async function getTaskTree(opts?: {
  projectId?: string;
  phaseId?: string;
  includeDone?: boolean;
}): Promise<TaskNode[]> {
  await connection();
  const where = and(
    isNull(tasks.parentId),
    opts?.includeDone ? undefined : isNull(tasks.doneAt),
    opts?.projectId ? eq(tasks.projectId, opts.projectId) : undefined,
    opts?.phaseId ? eq(tasks.phaseId, opts.phaseId) : undefined,
  );
  const rows = await db
    .select()
    .from(tasks)
    .where(where)
    .orderBy(...taskOrder);
  return withSubtasks(rows);
}

export async function getDoneToday(): Promise<TaskNode[]> {
  await connection();
  const today = todayIST();
  const rows = await db
    .select()
    .from(tasks)
    .where(
      and(
        isNull(tasks.parentId),
        isNotNull(tasks.doneAt),
        sql`(${tasks.doneAt} at time zone 'Asia/Kolkata')::date = ${today}::date`,
      ),
    )
    .orderBy(desc(tasks.doneAt));
  return withSubtasks(rows);
}

export async function getTasksDueBetween(
  from: string,
  to: string,
): Promise<Task[]> {
  await connection();
  return db
    .select()
    .from(tasks)
    .where(
      and(isNull(tasks.parentId), gte(tasks.due, from), lte(tasks.due, to)),
    )
    .orderBy(...taskOrder);
}

export type SprintTask = { id: string; title: string; due: string; projectName: string | null };

/** Open top-level tasks due in [from, to], with their project name, for the weekly sprint list. */
export async function getSprintTasks(from: string, to: string): Promise<SprintTask[]> {
  await connection();
  const rows = await db
    .select({ id: tasks.id, title: tasks.title, due: tasks.due, projectName: projects.name })
    .from(tasks)
    .leftJoin(projects, eq(tasks.projectId, projects.id))
    .where(
      and(isNull(tasks.parentId), isNull(tasks.doneAt), gte(tasks.due, from), lte(tasks.due, to)),
    )
    .orderBy(...taskOrder);
  return rows.map((r) => ({ ...r, due: r.due! }));
}

export async function getProjects(): Promise<ProjectSummary[]> {
  await connection();
  const projectRows = await db
    .select()
    .from(projects)
    .where(eq(projects.status, "active"))
    .orderBy(asc(projects.sort), asc(projects.createdAt));
  if (projectRows.length === 0) return [];
  const ids = projectRows.map((p) => p.id);
  const phaseRows = await db
    .select()
    .from(phases)
    .where(inArray(phases.projectId, ids))
    .orderBy(asc(phases.idx));
  const open = await db
    .select()
    .from(tasks)
    .where(
      and(
        inArray(tasks.projectId, ids),
        isNull(tasks.parentId),
        isNull(tasks.doneAt),
      ),
    )
    .orderBy(...taskOrder);
  const openNodes = await withSubtasks(open);

  return projectRows.map((p) => {
    const ps = phaseRows.filter((ph) => ph.projectId === p.id);
    const currentPhase = ps.find((ph) => !ph.doneAt) ?? null;
    const mine = openNodes.filter((t) => t.projectId === p.id);
    const nextTask = currentPhase
      ? (mine.find((t) => t.phaseId === currentPhase.id) ?? null)
      : null;
    return {
      ...p,
      phases: ps,
      currentPhase,
      nextTask,
      openCount: mine.length,
    };
  });
}

export async function getProject(slug: string): Promise<ProjectDetail | null> {
  await connection();
  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.slug, slug))
    .limit(1);
  if (!project) return null;
  const [phaseRows, taskRows, noteRows] = await Promise.all([
    db
      .select()
      .from(phases)
      .where(eq(phases.projectId, project.id))
      .orderBy(asc(phases.idx)),
    db
      .select()
      .from(tasks)
      .where(and(eq(tasks.projectId, project.id), isNull(tasks.parentId)))
      .orderBy(...taskOrder),
    db
      .select()
      .from(notes)
      .where(eq(notes.projectId, project.id))
      .orderBy(desc(notes.createdAt)),
  ]);
  const nodes = await withSubtasks(taskRows);
  return {
    project,
    phases: phaseRows.map((ph) => ({
      ...ph,
      tasks: nodes.filter((t) => t.phaseId === ph.id),
    })),
    unphased: nodes.filter((t) => !t.phaseId),
    notes: noteRows,
  };
}

export type MathPhaseState = {
  idx: number;
  name: string;
  done: boolean;
  tasksDone: number;
  tasksTotal: number;
  nextTask: string | null;
};
export type MathData = {
  phases: MathPhaseState[] | null;
  log: MathLog[];
  allLog: { day: string; minutes: number }[];
  lastAttempt: MathAttempt | null;
  running: MathAttempt | null;
};

/** An unfinished attempt older than this has run out of time and is no longer resumable. */
export const MATH_ATTEMPT_WINDOW_MS = 60 * 60_000;

export async function getMathData(): Promise<MathData> {
  await connection();
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.slug, "mathematics"))
    .limit(1);

  const phaseState = async (): Promise<MathPhaseState[] | null> => {
    if (!project) return null;
    const [phaseRows, taskRows] = await Promise.all([
      db.select().from(phases).where(eq(phases.projectId, project.id)).orderBy(asc(phases.idx)),
      db
        .select()
        .from(tasks)
        .where(and(eq(tasks.projectId, project.id), isNull(tasks.parentId)))
        .orderBy(...taskOrder),
    ]);
    return phaseRows.map((ph) => {
      const mine = taskRows.filter((t) => t.phaseId === ph.id);
      const open = mine.find((t) => !t.doneAt);
      return {
        idx: ph.idx,
        name: ph.name,
        done: !!ph.doneAt,
        tasksDone: mine.filter((t) => t.doneAt).length,
        tasksTotal: mine.length,
        nextTask: open ? open.title : null,
      };
    });
  };

  const [phaseList, log, allLog, finished, unfinished] = await Promise.all([
    phaseState(),
    db.select().from(mathLog).orderBy(desc(mathLog.day), desc(mathLog.createdAt)).limit(60),
    db.select({ day: mathLog.day, minutes: mathLog.minutes }).from(mathLog),
    db
      .select()
      .from(mathAttempts)
      .where(isNotNull(mathAttempts.finishedAt))
      .orderBy(desc(mathAttempts.finishedAt))
      .limit(1),
    db
      .select()
      .from(mathAttempts)
      .where(
        and(
          isNull(mathAttempts.finishedAt),
          gte(mathAttempts.startedAt, new Date(Date.now() - MATH_ATTEMPT_WINDOW_MS)),
        ),
      )
      .orderBy(desc(mathAttempts.startedAt))
      .limit(1),
  ]);

  return {
    phases: phaseList,
    log,
    allLog,
    lastAttempt: finished[0] ?? null,
    running: unfinished[0] ?? null,
  };
}

// Jarvis tab: today's Claude Code sessions (local only, no database).
export { getJarvisToday, type JarvisToday } from "@/lib/jarvis";
