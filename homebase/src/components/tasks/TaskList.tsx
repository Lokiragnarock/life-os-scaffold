"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import type { ProjectView, TaskView } from "@/components/home/types";
import { isPressable, isTyping, useHomeMode } from "@/components/shell";
import { createTask, toggleTask, updateTask } from "@/app/actions";
import { AddTask } from "./AddTask";
import { Check } from "./Check";
import { MarginNote } from "./MarginNote";
import { TaskRow } from "./TaskRow";

type Action =
  | { type: "toggle"; id: string }
  | { type: "add"; task: TaskView; parentId?: string }
  | { type: "patch"; id: string; patch: Partial<Pick<TaskView, "today" | "core">> };

function reduce(state: TaskView[], a: Action): TaskView[] {
  switch (a.type) {
    case "toggle":
      return state.map((t) =>
        t.id === a.id
          ? { ...t, done: !t.done }
          : { ...t, subtasks: t.subtasks.map((s) => (s.id === a.id ? { ...s, done: !s.done } : s)) },
      );
    case "add":
      if (a.parentId) {
        return state.map((t) =>
          t.id === a.parentId
            ? { ...t, subtasks: [...t.subtasks, { id: a.task.id, title: a.task.title, done: false }] }
            : t,
        );
      }
      return [...state, a.task];
    case "patch":
      return state.map((t) => (t.id === a.id ? { ...t, ...a.patch } : t));
  }
}

type Fade = { phase: "linger" | "leave"; node: TaskView; index: number };
type Cursor = { id: string; via: "mouse" | "key" };

const LINGER_MS = 600;
const LEAVE_MS = 200;
const NOTE_DELAY_MS = 250;
const NOTE_RESET_MS = 300;

function without<V>(m: Map<string, V>, id: string) {
  const next = new Map(m);
  next.delete(id);
  return next;
}

function metaFor(t: TaskView, projects: ProjectView[]): string {
  const p = projects.find((x) => x.id === t.projectId);
  const parts: string[] = [];
  if (p) {
    parts.push(p.name);
    const i = t.phaseId ? p.phases.findIndex((ph) => ph.id === t.phaseId) : -1;
    if (i >= 0) parts.push(`P${i + 1}`);
  }
  if (t.estMin) parts.push(`${t.estMin} min`);
  return parts.join(" · ");
}

export function TaskList({
  tasks,
  doneToday = [],
  projects = [],
  today,
  compact = false,
  note = false,
  defaults,
}: {
  tasks: TaskView[];
  doneToday?: TaskView[];
  projects?: ProjectView[];
  today: string;
  compact?: boolean;
  note?: boolean;
  defaults?: { projectId?: string | null; phaseId?: string | null };
}) {
  const { homeActive } = useHomeMode();
  const [items, dispatch] = useOptimistic(tasks, reduce);
  const [, startTransition] = useTransition();
  const [fading, setFading] = useState<Map<string, Fade>>(new Map());
  const [sessionDone, setSessionDone] = useState<Map<string, TaskView>>(new Map());
  const [restored, setRestored] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const first = tasks.find((t) => t.subtasks.some((s) => !s.done));
    return new Set(first ? [first.id] : []);
  });
  const [instant, setInstant] = useState(false);
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [noteId, setNoteId] = useState<string | null>(null);
  const [noteKey, setNoteKey] = useState(0);
  const [adding, setAdding] = useState(false);
  const [addingSub, setAddingSub] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const rowEls = useRef(new Map<string, HTMLElement>());
  const fadeTimers = useRef(new Map<string, number[]>());
  const enterTimer = useRef(0);
  const leaveTimer = useRef(0);
  const pending = useRef<string | null>(null);
  const session = useRef(false);

  const rows = useMemo(() => {
    const list = items.filter((t) => !t.done || fading.has(t.id));
    fading.forEach((f, id) => {
      if (!list.some((t) => t.id === id)) {
        list.splice(Math.min(f.index, list.length), 0, { ...f.node, done: true });
      }
    });
    return list;
  }, [items, fading]);

  const navigable = rows.filter((t) => !t.done && !fading.has(t.id));
  const defaultTask = navigable[0];
  const noteTask = rows.find((t) => t.id === (pinned ?? noteId)) ?? defaultTask;

  const doneList = useMemo(() => {
    const mine = [...sessionDone.values()].filter((t) => !restored.has(t.id));
    const server = doneToday.filter((t) => !sessionDone.has(t.id) && !restored.has(t.id));
    return [...mine, ...server];
  }, [sessionDone, doneToday, restored]);

  useLayoutEffect(() => {
    const el = noteTask ? rowEls.current.get(noteTask.id) : null;
    if (noteRef.current && listRef.current && el) {
      noteRef.current.style.top = `${
        el.getBoundingClientRect().top - listRef.current.getBoundingClientRect().top
      }px`;
    }
  });

  useEffect(() => {
    const timers = fadeTimers.current;
    return () => {
      timers.forEach((ts) => ts.forEach((t) => window.clearTimeout(t)));
      window.clearTimeout(enterTimer.current);
      window.clearTimeout(leaveTimer.current);
    };
  }, []);

  function act(action: Action | null, run: () => Promise<unknown>, onError?: () => void) {
    startTransition(async () => {
      if (action) dispatch(action);
      try {
        await run();
      } catch {
        onError?.();
      }
    });
  }

  function clearFade(id: string) {
    fadeTimers.current.get(id)?.forEach((t) => window.clearTimeout(t));
    fadeTimers.current.delete(id);
  }

  function tick(task: TaskView, index: number) {
    if (task.id.startsWith("tmp-")) return;
    const id = task.id;
    if (fading.has(id)) {
      clearFade(id);
      setFading((m) => without(m, id));
      setSessionDone((m) => without(m, id));
      act({ type: "toggle", id }, () => toggleTask(id));
      return;
    }
    setRestored((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
    setFading((m) => new Map(m).set(id, { phase: "linger", node: task, index }));
    setSessionDone((m) => new Map(m).set(id, { ...task, done: true }));
    const leave = window.setTimeout(
      () =>
        setFading((m) => {
          const f = m.get(id);
          return f ? new Map(m).set(id, { ...f, phase: "leave" }) : m;
        }),
      LINGER_MS,
    );
    const drop = window.setTimeout(() => {
      setFading((m) => without(m, id));
      fadeTimers.current.delete(id);
    }, LINGER_MS + LEAVE_MS);
    fadeTimers.current.set(id, [leave, drop]);
    act({ type: "toggle", id }, () => toggleTask(id), () => {
      clearFade(id);
      setFading((m) => without(m, id));
      setSessionDone((m) => without(m, id));
    });
  }

  function untick(task: TaskView) {
    setSessionDone((m) => without(m, task.id));
    setRestored((s) => new Set(s).add(task.id));
    act(null, () => toggleTask(task.id));
  }

  function tickSub(id: string) {
    if (id.startsWith("tmp-")) return;
    act({ type: "toggle", id }, () => toggleTask(id));
  }

  function add(title: string, parentId?: string) {
    const task: TaskView = {
      id: `tmp-${crypto.randomUUID()}`,
      title,
      core: null,
      today: null,
      due: null,
      estMin: null,
      projectId: defaults?.projectId ?? null,
      phaseId: defaults?.phaseId ?? null,
      done: false,
      subtasks: [],
    };
    act({ type: "add", task, parentId }, () =>
      createTask({
        title,
        parentId,
        projectId: parentId ? undefined : defaults?.projectId,
        phaseId: parentId ? undefined : defaults?.phaseId,
      }),
    );
  }

  function saveField(task: TaskView, field: "today" | "core", next: string) {
    if (task.id.startsWith("tmp-")) return;
    const value = next || null;
    act({ type: "patch", id: task.id, patch: { [field]: value } }, () =>
      updateTask(task.id, { [field]: value }),
    );
  }

  function toggleExpand(task: TaskView, viaKey: boolean) {
    const open = expanded.has(task.id);
    setInstant(viaKey);
    setExpanded((s) => {
      const next = new Set(s);
      if (open) next.delete(task.id);
      else next.add(task.id);
      return next;
    });
    setAddingSub(!open && viaKey && task.subtasks.length === 0 ? task.id : null);
  }

  function enterRow(id: string) {
    setCursor({ id, via: "mouse" });
    window.clearTimeout(leaveTimer.current);
    if (session.current) {
      setNoteId(id);
      return;
    }
    pending.current = id;
    if (enterTimer.current) return;
    enterTimer.current = window.setTimeout(() => {
      enterTimer.current = 0;
      session.current = true;
      setNoteId(pending.current);
      setNoteKey((k) => k + 1);
    }, NOTE_DELAY_MS);
  }

  function leaveList() {
    setCursor((c) => (c?.via === "mouse" ? null : c));
    window.clearTimeout(enterTimer.current);
    enterTimer.current = 0;
    if (cursor?.via === "key") return;
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => {
      session.current = false;
      setNoteId(null);
      setNoteKey((k) => k + 1);
    }, NOTE_RESET_MS);
  }

  useEffect(() => {
    if (!homeActive) return;
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const key = e.key.toLowerCase();

      if (key === "n") {
        e.preventDefault();
        setAdding(true);
      } else if (key === "j" || key === "k") {
        if (navigable.length === 0) return;
        const at = navigable.findIndex((t) => t.id === cursor?.id);
        const next =
          at < 0
            ? key === "j"
              ? 0
              : navigable.length - 1
            : Math.min(navigable.length - 1, Math.max(0, at + (key === "j" ? 1 : -1)));
        const id = navigable[next].id;
        window.clearTimeout(enterTimer.current);
        enterTimer.current = 0;
        window.clearTimeout(leaveTimer.current);
        session.current = true;
        setCursor({ id, via: "key" });
        setNoteId(id);
        rowEls.current.get(id)?.scrollIntoView({ block: "nearest" });
      } else if (key === " " || key === "enter") {
        if (isPressable(e.target) || cursor?.via !== "key") return;
        const index = rows.findIndex((t) => t.id === cursor.id);
        const task = rows[index];
        if (!task) return;
        e.preventDefault();
        if (key === " ") tick(task, index);
        else toggleExpand(task, true);
      } else if (key === "escape") {
        setCursor(null);
        setPinned(null);
        setNoteId(null);
        session.current = false;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="relative">
      <div ref={listRef} onPointerLeave={compact ? undefined : leaveList} className={compact ? "" : "w-[640px]"}>
        <ul aria-label="Tasks">
          {rows.map((t, index) => {
            const f = fading.get(t.id);
            return (
              <TaskRow
                key={t.id}
                task={t}
                done={t.done || !!f}
                leaving={f?.phase === "leave"}
                today={today}
                compact={compact}
                expanded={expanded.has(t.id)}
                instant={instant}
                active={compact ? cursor?.via === "key" && cursor.id === t.id : cursor?.id === t.id}
                addingSub={addingSub === t.id}
                registerRow={(id, el) => {
                  if (el) rowEls.current.set(id, el);
                  else rowEls.current.delete(id);
                }}
                onTick={() => tick(t, index)}
                onEnter={() => enterRow(t.id)}
                onPin={() => note && setPinned((p) => (p === t.id ? null : t.id))}
                onExpand={() => toggleExpand(t, false)}
                onToggleSub={tickSub}
                onAddSubOpen={() => setAddingSub(t.id)}
                onAddSubClose={() => setAddingSub(null)}
                onAddSub={(title) => add(title, t.id)}
              />
            );
          })}
        </ul>
        <AddTask
          label="+ add task"
          placeholder="add task"
          open={adding}
          onOpen={() => setAdding(true)}
          onClose={() => setAdding(false)}
          onSubmit={(title) => add(title)}
        />
        {doneList.length > 0 && (
          <div className="mt-4">
            <button
              type="button"
              aria-expanded={showDone}
              onClick={() => setShowDone((v) => !v)}
              className="hover-ink press font-mono text-[12px] leading-4 text-muted"
            >
              {doneList.length} done today
            </button>
            {showDone && (
              <ul aria-label="Done today" className="mt-2">
                {doneList.map((t) => (
                  <li key={t.id} className="flex items-start gap-4 py-1.5">
                    <span className="mt-[5px] flex">
                      <Check size={16} done title={t.title} onToggle={() => untick(t)} />
                    </span>
                    <span className="text-[15px] leading-[26px] text-muted line-through">
                      {t.title}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      {note && noteTask && (
        <div ref={noteRef} className="absolute left-[688px] top-0 w-[380px]">
          <MarginNote
            task={noteTask}
            meta={metaFor(noteTask, projects)}
            pinned={pinned === noteTask.id}
            animKey={noteKey}
            onSave={(field, next) => saveField(noteTask, field, next)}
          />
        </div>
      )}
    </div>
  );
}
