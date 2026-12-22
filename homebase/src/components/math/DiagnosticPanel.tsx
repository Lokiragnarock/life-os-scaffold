"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { finishMathAttempt, markMathQuestion, startMathAttempt } from "@/app/actions";
import type { MathAttempt } from "@/db/schema";
import { todayIST } from "@/lib/dates";
import type { Mark, Marks, MathDiagnosticConfig, MathSection } from "@/lib/math";

const LABEL = "font-mono text-[11px] leading-4 tracking-[0.08em] text-muted uppercase";
const BUTTON =
  "m-btn rounded-[2px] border border-ink px-3 py-1.5 font-mono text-[13px] text-ink disabled:border-line disabled:text-muted";
const MARKS: Mark[] = ["right", "wrong", "skip"];

function sourcingNote(s: MathSection): string | null {
  return s.questions.length < s.target ? `needs sourcing · ${s.questions.length}/${s.target}` : null;
}

function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function DiagnosticPanel({
  config,
  last,
  running,
  setLast,
  setRunning,
}: {
  config: MathDiagnosticConfig;
  last: MathAttempt | null;
  running: MathAttempt | null;
  setLast: (a: MathAttempt | null) => void;
  setRunning: (a: MathAttempt | null) => void;
}) {
  if (running) {
    return (
      <Running
        key={running.id}
        config={config}
        attempt={running}
        onFinished={(a) => {
          setLast(a);
          setRunning(null);
        }}
      />
    );
  }
  return <Idle config={config} last={last} onStarted={setRunning} />;
}

function Idle({
  config,
  last,
  onStarted,
}: {
  config: MathDiagnosticConfig;
  last: MathAttempt | null;
  onStarted: (a: MathAttempt) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasQuestions = config.sections.some((s) => s.questions.length > 0);

  async function start() {
    setPending(true);
    setError(null);
    try {
      onStarted(await startMathAttempt());
    } catch {
      setError("could not start");
      setPending(false);
    }
  }

  return (
    <div>
      {last?.finishedAt ? (
        <p className={LABEL}>Last attempt · {todayIST(new Date(last.finishedAt))}</p>
      ) : (
        <p className={LABEL}>No attempt yet</p>
      )}
      <ul className="mt-2">
        {config.sections.map((s) => {
          const score = last?.scores?.[s.id];
          const weakest = last?.weakest === s.id;
          const note = sourcingNote(s);
          return (
            <li
              key={s.id}
              className={`flex items-baseline gap-4 border-l-2 py-2 pl-3 ${
                weakest ? "border-ink" : "border-transparent"
              }`}
            >
              <span className="w-[240px] shrink-0">{s.name}</span>
              <span className="w-[48px] shrink-0 font-mono text-[13px]">
                {score ? `${score.right}/${score.total}` : "·"}
              </span>
              {weakest ? <span className="font-mono text-[12px] text-ink">start here</span> : null}
              {note ? <span className="font-mono text-[12px] text-muted">{note}</span> : null}
            </li>
          );
        })}
      </ul>
      <div className="mt-6 flex items-center gap-4">
        <button type="button" onClick={start} disabled={!hasQuestions || pending} className={BUTTON}>
          Start diagnostic
        </button>
        <span className="font-mono text-[12px] text-muted">
          {!hasQuestions ? "no questions sourced yet" : error ?? `${config.minutes} min`}
        </span>
      </div>
    </div>
  );
}

function Running({
  config,
  attempt,
  onFinished,
}: {
  config: MathDiagnosticConfig;
  attempt: MathAttempt;
  onFinished: (a: MathAttempt) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [marks, setMarks] = useState<Marks>(attempt.marks);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const finishing = useRef(false);

  const end = new Date(attempt.startedAt).getTime() + config.minutes * 60_000;
  const remaining = Math.max(0, end - now);

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      await queue.current.catch(() => {});
      onFinished(await finishMathAttempt(attempt.id));
    } catch {
      finishing.current = false;
      setError("could not finish, try again");
    }
  }, [attempt.id, onFinished]);

  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  useEffect(() => {
    const t = window.setInterval(() => {
      const ms = Date.now();
      setNow(ms);
      if (ms >= end) void finishRef.current();
    }, 1000);
    return () => window.clearInterval(t);
  }, [end]);

  function mark(questionId: string, value: Mark) {
    const prev = marks[questionId];
    if (prev === value) return;
    setMarks((m) => ({ ...m, [questionId]: value }));
    setError(null);
    queue.current = queue.current
      .catch(() => {})
      .then(() => markMathQuestion(attempt.id, questionId, value))
      .catch(() => {
        setMarks((m) => {
          const next = { ...m };
          if (prev) next[questionId] = prev;
          else delete next[questionId];
          return next;
        });
        setError("could not save a mark");
      });
  }

  const visible = config.sections.filter((s) => s.questions.length > 0);
  const offsets = visible.map((_, i) =>
    visible.slice(0, i).reduce((a, s) => a + s.questions.length, 0),
  );
  return (
    <div>
      <div className="flex items-baseline gap-5">
        <span className="font-mono text-[28px] leading-8" aria-label="Time remaining">
          {clock(remaining)}
        </span>
        <button type="button" onClick={finish} className={BUTTON}>
          Finish
        </button>
        {error ? <span className="font-mono text-[12px] text-muted">{error}</span> : null}
      </div>
      {visible.map((s, si) => (
          <section key={s.id} className="mt-8">
            <h2 className={LABEL}>{s.name}</h2>
            <ol className="mt-3">
              {s.questions.map((q, qi) => {
                const n = offsets[si] + qi + 1;
                return (
                  <li key={q.id} className="border-t border-line py-5">
                    <div className="flex gap-4">
                      <span className="w-[28px] shrink-0 font-mono text-[13px] text-muted">{n}</span>
                      <div className="min-w-0 flex-1">
                        <p className="whitespace-pre-wrap">{q.text}</p>
                        <p className="mt-2 font-mono text-[12px] leading-5 text-muted">
                          {q.source} · {q.ref} ·{" "}
                          <a
                            href={q.url}
                            target="_blank"
                            rel="noreferrer"
                            className="m-hover underline decoration-faint underline-offset-4"
                          >
                            source
                          </a>{" "}
                          <a
                            href={q.solutionUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="m-hover underline decoration-faint underline-offset-4"
                          >
                            solution
                          </a>
                        </p>
                        <div className="mt-3 flex gap-2" role="group" aria-label={`Mark question ${n}`}>
                          {MARKS.map((m) => (
                            <button
                              key={m}
                              type="button"
                              aria-pressed={marks[q.id] === m}
                              onClick={() => mark(q.id, m)}
                              className={`m-btn rounded-[2px] border px-3 py-1 font-mono text-[12px] ${
                                marks[q.id] === m
                                  ? "border-ink bg-ink text-surface"
                                  : "border-line text-muted"
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
    </div>
  );
}
