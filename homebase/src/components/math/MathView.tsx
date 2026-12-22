"use client";

import { useState, useSyncExternalStore } from "react";
import type { MathAttempt, MathLog } from "@/db/schema";
import type { MathData } from "@/lib/data";
import { headerDate } from "@/lib/dates";
import type { MathDiagnosticConfig, MathPathConfig } from "@/lib/math";
import { createStore } from "../shell/store";
import { DiagnosticPanel } from "./DiagnosticPanel";
import { LogPanel } from "./LogPanel";
import { PathPanel } from "./PathPanel";
import "./math.css";

type Sub = "path" | "diagnostic" | "log";
const SUBS: { id: Sub; label: string }[] = [
  { id: "path", label: "Path" },
  { id: "diagnostic", label: "Diagnostic" },
  { id: "log", label: "Log" },
];

const subStore = createStore<Sub>(
  "session",
  "hb:math",
  "path",
  (v): v is Sub => v === "path" || v === "diagnostic" || v === "log",
);

export function MathView({
  data,
  today,
  path,
  diagnostic,
}: {
  data: MathData;
  today: string;
  path: MathPathConfig;
  diagnostic: MathDiagnosticConfig;
}) {
  const sub = useSyncExternalStore(subStore.subscribe, subStore.get, subStore.getServer);
  const [log, setLog] = useState<MathLog[]>(data.log);
  const [allLog, setAllLog] = useState(data.allLog);
  const [last, setLast] = useState<MathAttempt | null>(data.lastAttempt);
  const [running, setRunning] = useState<MathAttempt | null>(data.running);

  return (
    <div className="max-w-[1200px] px-12 pt-10 pb-24">
      <p className="font-mono text-[11px] leading-4 tracking-[0.08em] text-muted uppercase">
        {headerDate(today)}
      </p>
      <h1 className="mt-2 text-[40px] leading-[44px] font-semibold tracking-[-0.03em]">
        Mathematics
      </h1>
      <div role="tablist" aria-label="Mathematics" className="mt-5 flex gap-5 font-mono text-[13px]">
        {SUBS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={sub === s.id}
            onClick={() => subStore.set(s.id)}
            className={`m-hover ${sub === s.id ? "text-ink" : "text-muted"}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="mt-8">
        {sub === "path" ? (
          <PathPanel path={path} phases={data.phases} latest={log[0] ?? null} />
        ) : null}
        {sub === "diagnostic" ? (
          <DiagnosticPanel
            config={diagnostic}
            last={last}
            running={running}
            setLast={setLast}
            setRunning={setRunning}
          />
        ) : null}
        {sub === "log" ? (
          <LogPanel
            today={today}
            books={path.phases
              .flatMap((p) => p.books)
              .concat(path.branches.flatMap((b) => b.books))}
            log={log}
            allLog={allLog}
            setLog={setLog}
            setAllLog={setAllLog}
          />
        ) : null}
      </div>
    </div>
  );
}
