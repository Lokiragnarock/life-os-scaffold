"use client";

import Link from "next/link";
import { startTransition, useMemo, useOptimistic } from "react";
import { addNote, completePhase, createTask, reopenPhase, toggleTask } from "@/app/actions";
import type { Note, Project, Task } from "@/db/schema";
import type { PhaseWithTasks, TaskNode } from "@/lib/data";
import { type Ctl, CtlContext } from "./ctx";
import { Notes } from "./notes";
import { Panel } from "./panel";
import { Phases } from "./phases";
import { reduce } from "./reducer";
import "./project.css";

function draft(p: Partial<Task> & { title: string }): Task {
  const now = new Date();
  return {
    id: `tmp-${crypto.randomUUID()}`,
    parentId: null,
    projectId: null,
    phaseId: null,
    core: null,
    today: null,
    due: null,
    estMin: null,
    doneAt: null,
    sort: 0,
    vaultRef: null,
    createdAt: now,
    updatedAt: now,
    ...p,
  };
}

function fail(e: unknown) {
  console.error(e);
}

export function ProjectView({
  project,
  phases,
  unphased,
  notes,
  today,
}: {
  project: Project;
  phases: PhaseWithTasks[];
  unphased: TaskNode[];
  notes: Note[];
  today: string;
}) {
  const base = useMemo(() => ({ phases, unphased }), [phases, unphased]);
  const [data, act] = useOptimistic(base, reduce);
  const [list, addOpt] = useOptimistic(
    notes,
    (cur: Note[], n: Note) => [n, ...cur],
  );
  const current = data.phases.find((p) => !p.doneAt) ?? null;

  const ctl: Ctl = {
    projectId: project.id,
    today,
    toggle: (id) =>
      startTransition(async () => {
        act({ t: "toggle", id, at: new Date() });
        await toggleTask(id).catch(fail);
      }),
    create: ({ title, parentId, phaseId }) =>
      startTransition(async () => {
        act({
          t: "add",
          task: draft({
            title,
            parentId: parentId ?? null,
            phaseId: phaseId ?? null,
            projectId: project.id,
          }),
        });
        await createTask({
          title,
          parentId,
          phaseId,
          projectId: project.id,
        }).catch(fail);
      }),
    setPhaseDone: (id, done) =>
      startTransition(async () => {
        act({ t: "phase", id, at: done ? new Date() : null });
        await (done ? completePhase(id) : reopenPhase(id)).catch(fail);
      }),
  };

  const onNote = (body: string) =>
    startTransition(async () => {
      addOpt({
        id: `tmp-${crypto.randomUUID()}`,
        projectId: project.id,
        body,
        createdAt: new Date(),
        vaultSynced: false,
      });
      await addNote(project.id, body).catch(fail);
    });

  const head = project.goal ? 157 : 127;

  return (
    <CtlContext.Provider value={ctl}>
      <main
        className="mx-auto max-w-[1200px] px-12 pb-12"
        style={{ "--hb-head": `${head}px` } as React.CSSProperties}
      >
        <header className="pt-8 pb-6">
          <Link
            href="/"
            className="hb-press inline-block font-mono text-[13px] leading-5 text-muted hover:text-ink"
          >
            ← Home
          </Link>
          <h1 className="mt-2 text-[40px] leading-[44px] font-semibold tracking-[-0.03em]">
            {project.name}
          </h1>
          {project.goal && (
            <p className="mt-1 text-[17px] leading-[26px] text-muted">
              for: {project.goal}
            </p>
          )}
        </header>
        <div className="grid grid-cols-12">
          <div className="col-span-5 min-w-0 pr-10">
            <Phases phases={data.phases} unphased={data.unphased} />
            <div className="mt-10">
              <Notes notes={list} onAdd={onNote} />
            </div>
          </div>
          <div className="col-span-7 min-w-0 border-l border-line pl-10">
            <div className="sticky top-4 h-[max(480px,calc(100dvh-36px-var(--hb-head)-16px))]">
              <Panel
                projectId={project.id}
                name={project.name}
                mindmap={project.mindmap}
                sketch={project.sketch}
                onTask={(title) => ctl.create({ title, phaseId: current?.id ?? null })}
              />
            </div>
          </div>
        </div>
      </main>
    </CtlContext.Provider>
  );
}
