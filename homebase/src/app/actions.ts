"use server";

import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import diagnosticConfig from "@/data/math/diagnostic.json";
import { mathAttempts, mathLog, notes, phases, projects, tasks } from "@/db/schema";
import { isMark, scoreAttempt, type MathDiagnosticConfig, type Marks } from "@/lib/math";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function uuid(v: unknown, label: string): string {
  if (typeof v !== "string" || !UUID.test(v)) throw new Error(`Invalid ${label}`);
  return v;
}

function isoDate(v: unknown): string {
  if (typeof v !== "string" || !DATE.test(v)) throw new Error("Invalid due date");
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) {
    throw new Error("Invalid due date");
  }
  return v;
}

function text(v: unknown, label: string): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) throw new Error(`${label} is required`);
  return s;
}

function optText(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string") throw new Error("Invalid text");
  const s = v.trim();
  return s ? s : null;
}

function minutes(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 100_000) {
    throw new Error("Invalid estimate");
  }
  return v;
}

function refresh() {
  revalidatePath("/");
  revalidatePath("/p/[slug]", "page");
}

export type TaskPatch = {
  title?: string;
  core?: string | null;
  today?: string | null;
  due?: string | null;
  estMin?: number | null;
  sort?: number;
  phaseId?: string | null;
};

export async function createTask(input: {
  title: string;
  parentId?: string | null;
  projectId?: string | null;
  phaseId?: string | null;
  due?: string | null;
  core?: string | null;
  today?: string | null;
  estMin?: number | null;
}) {
  const title = text(input?.title, "Title");
  let parentId: string | null = null;
  let projectId = input.projectId ? uuid(input.projectId, "projectId") : null;
  let phaseId = input.phaseId ? uuid(input.phaseId, "phaseId") : null;

  if (input.parentId) {
    parentId = uuid(input.parentId, "parentId");
    const [parent] = await db
      .select({ projectId: tasks.projectId, phaseId: tasks.phaseId })
      .from(tasks)
      .where(eq(tasks.id, parentId));
    if (!parent) throw new Error("Parent task not found");
    projectId = parent.projectId;
    phaseId = parent.phaseId;
  } else if (phaseId) {
    const [phase] = await db
      .select({ projectId: phases.projectId })
      .from(phases)
      .where(eq(phases.id, phaseId));
    if (!phase) throw new Error("Phase not found");
    projectId = phase.projectId;
  }

  const [{ next }] = await db
    .select({ next: sql<number>`coalesce(max(${tasks.sort}), 0) + 1` })
    .from(tasks)
    .where(parentId ? eq(tasks.parentId, parentId) : isNull(tasks.parentId));

  const [row] = await db
    .insert(tasks)
    .values({
      title,
      parentId,
      projectId,
      phaseId,
      due: input.due ? isoDate(input.due) : null,
      core: optText(input.core),
      today: optText(input.today),
      estMin: minutes(input.estMin),
      sort: Number(next),
    })
    .returning();
  refresh();
  return row;
}

export async function toggleTask(id: string) {
  uuid(id, "id");
  const [row] = await db.select().from(tasks).where(eq(tasks.id, id));
  if (!row) throw new Error("Task not found");
  const now = new Date();
  if (row.doneAt) {
    await db
      .update(tasks)
      .set({ doneAt: null, updatedAt: now })
      .where(eq(tasks.id, id));
  } else {
    await db
      .update(tasks)
      .set({ doneAt: now, updatedAt: now })
      .where(eq(tasks.id, id));
    await db
      .update(tasks)
      .set({ doneAt: now, updatedAt: now })
      .where(and(eq(tasks.parentId, id), isNull(tasks.doneAt)));
  }
  refresh();
  return { id, done: !row.doneAt };
}

export async function updateTask(id: string, patch: TaskPatch) {
  uuid(id, "id");
  const set: Partial<typeof tasks.$inferInsert> = { updatedAt: new Date() };
  if (patch.title !== undefined) set.title = text(patch.title, "Title");
  if (patch.core !== undefined) set.core = optText(patch.core);
  if (patch.today !== undefined) set.today = optText(patch.today);
  if (patch.due !== undefined) set.due = patch.due ? isoDate(patch.due) : null;
  if (patch.estMin !== undefined) set.estMin = minutes(patch.estMin);
  if (patch.sort !== undefined) {
    if (!Number.isInteger(patch.sort)) throw new Error("Invalid sort");
    set.sort = patch.sort;
  }
  if (patch.phaseId !== undefined) {
    if (patch.phaseId === null) {
      set.phaseId = null;
    } else {
      const phaseId = uuid(patch.phaseId, "phaseId");
      const [phase] = await db
        .select({ projectId: phases.projectId })
        .from(phases)
        .where(eq(phases.id, phaseId));
      if (!phase) throw new Error("Phase not found");
      set.phaseId = phaseId;
      set.projectId = phase.projectId;
    }
  }
  const [row] = await db
    .update(tasks)
    .set(set)
    .where(eq(tasks.id, id))
    .returning();
  if (!row) throw new Error("Task not found");
  refresh();
  return row;
}

export async function deleteTask(id: string) {
  uuid(id, "id");
  await db.delete(tasks).where(eq(tasks.id, id));
  refresh();
}

export async function addNote(projectId: string, body: string) {
  uuid(projectId, "projectId");
  const clean = text(body, "Note");
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.id, projectId));
  if (!project) throw new Error("Project not found");
  const [row] = await db
    .insert(notes)
    .values({ projectId, body: clean })
    .returning();
  refresh();
  return row;
}

async function setPhaseDone(phaseId: string, done: boolean) {
  uuid(phaseId, "phaseId");
  const [row] = await db
    .update(phases)
    .set({ doneAt: done ? new Date() : null })
    .where(eq(phases.id, phaseId))
    .returning();
  if (!row) throw new Error("Phase not found");
  await db
    .update(projects)
    .set({ updatedAt: new Date() })
    .where(eq(projects.id, row.projectId));
  refresh();
  return row;
}

export async function completePhase(phaseId: string) {
  return setPhaseDone(phaseId, true);
}

export async function reopenPhase(phaseId: string) {
  return setPhaseDone(phaseId, false);
}

export async function setMindmap(projectId: string, markdown: string) {
  uuid(projectId, "projectId");
  if (typeof markdown !== "string") throw new Error("Invalid markdown");
  if (markdown.length > 200_000) throw new Error("Mind map too large");
  const [row] = await db
    .update(projects)
    .set({ mindmap: markdown, updatedAt: new Date() })
    .where(eq(projects.id, projectId))
    .returning({ id: projects.id });
  if (!row) throw new Error("Project not found");
  refresh();
}

export async function setSketch(projectId: string, json: unknown) {
  uuid(projectId, "projectId");
  if (json !== null && typeof json !== "object") {
    throw new Error("Invalid sketch");
  }
  if (JSON.stringify(json).length > 5_000_000) throw new Error("Sketch too large");
  const [row] = await db
    .update(projects)
    .set({ sketch: json, updatedAt: new Date() })
    .where(eq(projects.id, projectId))
    .returning({ id: projects.id });
  if (!row) throw new Error("Project not found");
}

// ---- Math tab ----

const DIAGNOSTIC = diagnosticConfig as MathDiagnosticConfig;
const ATTEMPT_WINDOW_MS = DIAGNOSTIC.minutes * 60_000;

export async function addMathLog(input: {
  day: string;
  source: string;
  problem: string;
  status: "solved" | "stuck";
  minutes: number;
  note?: string | null;
}) {
  const day = isoDate(input?.day);
  const source = text(input.source, "Source");
  const problem = text(input.problem, "Problem");
  if (input.status !== "solved" && input.status !== "stuck") throw new Error("Invalid status");
  if (
    typeof input.minutes !== "number" ||
    !Number.isInteger(input.minutes) ||
    input.minutes < 0 ||
    input.minutes > 1440
  ) {
    throw new Error("Invalid minutes");
  }
  const note = optText(input.note);
  if (note && note.length > 200) throw new Error("Note is too long");
  const [row] = await db
    .insert(mathLog)
    .values({ day, source, problem, status: input.status, minutes: input.minutes, note })
    .returning();
  revalidatePath("/");
  return row;
}

export async function deleteMathLog(id: string) {
  uuid(id, "id");
  await db.delete(mathLog).where(eq(mathLog.id, id));
  revalidatePath("/");
  return { id };
}

export async function startMathAttempt() {
  const [running] = await db
    .select()
    .from(mathAttempts)
    .where(
      and(
        isNull(mathAttempts.finishedAt),
        gte(mathAttempts.startedAt, new Date(Date.now() - ATTEMPT_WINDOW_MS)),
      ),
    )
    .orderBy(desc(mathAttempts.startedAt))
    .limit(1);
  if (running) return running;
  if (!DIAGNOSTIC.sections.some((s) => s.questions.length > 0)) {
    throw new Error("No diagnostic questions yet");
  }
  const [row] = await db.insert(mathAttempts).values({}).returning();
  revalidatePath("/");
  return row;
}

export async function markMathQuestion(attemptId: string, questionId: string, mark: string) {
  uuid(attemptId, "attemptId");
  if (!isMark(mark)) throw new Error("Invalid mark");
  if (!DIAGNOSTIC.sections.some((s) => s.questions.some((q) => q.id === questionId))) {
    throw new Error("Unknown question");
  }
  // Merge in SQL so concurrent clicks on different questions do not overwrite each other.
  const patch = JSON.stringify({ [questionId]: mark });
  const [row] = await db
    .update(mathAttempts)
    .set({ marks: sql`${mathAttempts.marks} || ${patch}::jsonb` })
    .where(and(eq(mathAttempts.id, attemptId), isNull(mathAttempts.finishedAt)))
    .returning();
  if (!row) throw new Error("Attempt not found or already finished");
  return row;
}

export async function finishMathAttempt(attemptId: string) {
  uuid(attemptId, "attemptId");
  const [current] = await db.select().from(mathAttempts).where(eq(mathAttempts.id, attemptId));
  if (!current) throw new Error("Attempt not found");
  if (current.finishedAt) return current;
  const { scores, weakest } = scoreAttempt(DIAGNOSTIC.sections, current.marks as Marks);
  const [row] = await db
    .update(mathAttempts)
    .set({ finishedAt: new Date(), scores, weakest })
    .where(and(eq(mathAttempts.id, attemptId), isNull(mathAttempts.finishedAt)))
    .returning();
  revalidatePath("/");
  return row ?? current;
}
