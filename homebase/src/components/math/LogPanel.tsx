"use client";

import { useMemo, useRef, useState } from "react";
import { addMathLog, deleteMathLog } from "@/app/actions";
import type { MathLog } from "@/db/schema";
import { hours, totalMinutes, weekMinutes, weeklyStreak, type MathBook } from "@/lib/math";

const INPUT =
  "block w-full rounded-[2px] border border-line bg-surface px-3 py-2 text-[15px] leading-[22px] text-ink outline-none transition-colors duration-100 placeholder:text-muted focus:border-ink";
const MONO_INPUT = `${INPUT} font-mono text-[13px]`;
const COLS =
  "grid grid-cols-[96px_minmax(0,1.1fr)_minmax(0,1.5fr)_56px_56px_minmax(0,1.4fr)_52px] gap-x-4";

function byNewest(a: MathLog, b: MathLog): number {
  if (a.day !== b.day) return a.day < b.day ? 1 : -1;
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

export function LogPanel({
  today,
  books,
  log,
  allLog,
  setLog,
  setAllLog,
}: {
  today: string;
  books: MathBook[];
  log: MathLog[];
  allLog: { day: string; minutes: number }[];
  setLog: (fn: (prev: MathLog[]) => MathLog[]) => void;
  setAllLog: (fn: (prev: { day: string; minutes: number }[]) => { day: string; minutes: number }[]) => void;
}) {
  const [day, setDay] = useState(today);
  const [source, setSource] = useState("");
  const [problem, setProblem] = useState("");
  const [status, setStatus] = useState<"solved" | "stuck">("solved");
  const [mins, setMins] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problemRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => {
    const streak = weeklyStreak(
      allLog.map((r) => r.day),
      today,
    );
    return `streak ${streak} ${streak === 1 ? "week" : "weeks"} · ${hours(totalMinutes(allLog))} h total · ${hours(weekMinutes(allLog, today))} h this week`;
  }, [allLog, today]);

  async function add() {
    if (pending) return;
    const minutes = mins.trim() === "" ? 0 : Number(mins);
    if (!source.trim() || !problem.trim()) {
      setError("source and problem are required");
      return;
    }
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
      setError("minutes must be 0 to 1440");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const row = await addMathLog({ day, source, problem, status, minutes, note: note || null });
      setLog((prev) => [row, ...prev].sort(byNewest).slice(0, 60));
      setAllLog((prev) => [...prev, { day: row.day, minutes: row.minutes }]);
      setProblem("");
      setNote("");
      setMins("");
      problemRef.current?.focus();
    } catch {
      setError("could not save");
    } finally {
      setPending(false);
    }
  }

  async function remove(row: MathLog) {
    setLog((prev) => prev.filter((r) => r.id !== row.id));
    try {
      await deleteMathLog(row.id);
      setAllLog((prev) => {
        const i = prev.findIndex((r) => r.day === row.day && r.minutes === row.minutes);
        return i < 0 ? prev : prev.filter((_, k) => k !== i);
      });
    } catch {
      setLog((prev) => [...prev, row].sort(byNewest));
      setError("could not delete");
    }
  }

  return (
    <div>
      <p className="font-mono text-[13px] text-muted">{stats}</p>

      <form
        className="mt-5 flex flex-wrap items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <input
          type="date"
          value={day}
          onChange={(e) => setDay(e.target.value)}
          aria-label="Date"
          className={`${MONO_INPUT} w-[150px]`}
        />
        <input
          value={source}
          onChange={(e) => setSource(e.target.value)}
          list="math-books"
          aria-label="Source"
          placeholder="source"
          autoComplete="off"
          className={`${INPUT} w-[220px]`}
        />
        <datalist id="math-books">
          {books.map((b) => (
            <option key={b.url} value={b.title} />
          ))}
        </datalist>
        <input
          ref={problemRef}
          value={problem}
          onChange={(e) => setProblem(e.target.value)}
          aria-label="Problem"
          placeholder="problem"
          autoComplete="off"
          className={`${INPUT} w-[220px]`}
        />
        <button
          type="button"
          aria-label="Status"
          onClick={() => setStatus((s) => (s === "solved" ? "stuck" : "solved"))}
          className="m-btn flex h-[42px] items-center gap-1 rounded-[2px] border border-line bg-surface px-3 font-mono text-[13px]"
        >
          <span className={status === "solved" ? "text-ink" : "text-muted"}>solved</span>
          <span aria-hidden className="text-faint">
            /
          </span>
          <span className={status === "stuck" ? "text-ink" : "text-muted"}>stuck</span>
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={1440}
          value={mins}
          onChange={(e) => setMins(e.target.value)}
          aria-label="Minutes"
          placeholder="min"
          className={`${MONO_INPUT} w-[80px]`}
        />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          aria-label="Note"
          placeholder="note"
          autoComplete="off"
          className={`${INPUT} min-w-[160px] flex-1`}
        />
        <button
          type="submit"
          disabled={pending}
          className="m-btn h-[42px] rounded-[2px] border border-ink px-4 font-mono text-[13px] text-ink disabled:border-line disabled:text-muted"
        >
          add
        </button>
      </form>
      {error ? <p className="mt-2 font-mono text-[12px] text-muted">{error}</p> : null}

      <ul className="mt-6 border-t border-line">
        {log.length === 0 ? (
          <li className="py-4 font-mono text-[13px] text-muted">nothing logged yet</li>
        ) : null}
        {log.map((r) => (
          <li key={r.id} className={`m-row ${COLS} items-baseline border-b border-line py-2.5`}>
            <span className="font-mono text-[13px]">{r.day}</span>
            <span className="min-w-0 text-[15px] leading-[22px] break-words">{r.source}</span>
            <span className="min-w-0 text-[15px] leading-[22px] break-words">{r.problem}</span>
            <span
              className={`font-mono text-[13px] ${r.status === "stuck" ? "text-muted" : "text-ink"}`}
            >
              {r.status}
            </span>
            <span className="font-mono text-[13px]">{r.minutes}m</span>
            <span className="min-w-0 text-[15px] leading-[22px] break-words text-muted">
              {r.note ?? ""}
            </span>
            <button
              type="button"
              onClick={() => remove(r)}
              aria-label={`Delete ${r.problem}`}
              className="m-del m-hover justify-self-end font-mono text-[12px] text-muted"
            >
              delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
