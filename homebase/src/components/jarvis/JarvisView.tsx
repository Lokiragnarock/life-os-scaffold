"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { headerDate, todayIST } from "@/lib/dates";
import type { JarvisToday } from "@/lib/jarvis";
import { createStore } from "../shell/store";
import "./jarvis.css";

type Msg = { id: number; kind: "you" | "jarvis" | "tool"; text: string };

const challengeStore = createStore<"on" | "off">(
  "local",
  "hb:jarvis:challenge",
  "on",
  (v): v is "on" | "off" => v === "on" || v === "off",
);
// An empty string means no session yet.
const sessionStore = createStore<string>("session", "hb:jarvis:session", "", (v): v is string => v === v);

const label = "font-mono text-[11px] leading-4 tracking-[0.08em] text-muted uppercase";

async function fetchToday(): Promise<JarvisToday | null> {
  try {
    const r = await fetch("/api/jarvis/today", { cache: "no-store" });
    return r.ok ? ((await r.json()) as JarvisToday) : null;
  } catch {
    return null;
  }
}

export function JarvisView() {
  const [today, setToday] = useState<JarvisToday | null>(null);
  const [failed, setFailed] = useState(false);

  const apply = useCallback((r: JarvisToday | null) => {
    if (r) setToday(r);
    setFailed(r === null);
  }, []);

  const load = useCallback(() => {
    void fetchToday().then(apply);
  }, [apply]);

  useEffect(() => {
    let alive = true;
    void fetchToday().then((r) => {
      if (alive) apply(r);
    });
    return () => {
      alive = false;
    };
  }, [apply]);

  return (
    <div className="flex h-full max-w-[1200px] flex-col px-12 pt-10">
      <div className="shrink-0">
        <p className={label}>{headerDate(todayIST())}</p>
        <h1 className="mt-2 text-[40px] leading-[44px] font-semibold tracking-[-0.03em]">Jarvis</h1>
      </div>
      <div className="mt-8 grid min-h-0 flex-1 grid-cols-12">
        <div className="col-span-5 min-h-0 overflow-y-auto pr-8 pb-10">
          <TodayPanel today={today} failed={failed} onRefresh={load} />
        </div>
        <div className="col-span-7 flex min-h-0 flex-col border-l border-line pb-8 pl-8">
          <Talk folders={today?.folders ?? []} />
        </div>
      </div>
    </div>
  );
}

function TodayPanel({
  today,
  failed,
  onRefresh,
}: {
  today: JarvisToday | null;
  failed: boolean;
  onRefresh: () => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className={label}>Sessions</p>
        <button type="button" onClick={onRefresh} className="j-hover font-mono text-[12px] text-muted">
          refresh
        </button>
      </div>
      {failed ? (
        <p className="mt-3 font-mono text-[12px] text-muted">could not read today</p>
      ) : !today ? null : today.sessions.length === 0 ? (
        <p className="mt-3 font-mono text-[12px] text-muted">no Claude Code sessions today</p>
      ) : (
        <>
          <p className="mt-1 font-mono text-[12px] text-muted">
            {today.sessions.length} sessions · {today.totalTools} tools
          </p>
          <ul className="mt-3">
            {today.sessions.map((s) => (
              <li key={s.id} className="flex items-baseline gap-3 border-t border-line py-3">
                <span className="w-11 shrink-0 font-mono text-[13px] text-muted">{s.time}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{s.name}</span>
                  <span className="block truncate text-[14px] text-muted">{s.title}</span>
                </span>
                <span className="shrink-0 font-mono text-[12px] text-muted">{s.tools} tools</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {today && today.commits.length > 0 ? (
        <div className="mt-8">
          <p className={label}>Commits</p>
          <ul className="mt-3">
            {today.commits.map((c, i) => (
              <li key={`${c.repo}-${i}`} className="flex items-baseline gap-3 border-t border-line py-3">
                <span className="w-11 shrink-0 font-mono text-[13px] text-muted">{c.time}</span>
                <span className="shrink-0 text-[15px]">{c.repo}</span>
                <span className="min-w-0 flex-1 truncate text-[14px] text-muted">{c.subject}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function shorten(target: string, cwd: string) {
  const t = target.replace(/\\/g, "/");
  const c = `${cwd.replace(/\\/g, "/").replace(/\/+$/, "")}/`;
  return t.toLowerCase().startsWith(c.toLowerCase()) ? t.slice(c.length) : t;
}

type Ev = { type: string; id?: string; text?: string; name?: string; target?: string; message?: string };

function Talk({ folders }: { folders: { path: string; name: string }[] }) {
  const challenge = useSyncExternalStore(challengeStore.subscribe, challengeStore.get, challengeStore.getServer);
  const sessionId = useSyncExternalStore(sessionStore.subscribe, sessionStore.get, sessionStore.getServer);
  const [folder, setFolder] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [running, setRunning] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const seq = useRef(0);
  const streamRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const cwd = folder && folders.some((f) => f.path === folder) ? folder : (folders[0]?.path ?? "");

  useEffect(() => {
    const el = streamRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, running]);

  useEffect(() => {
    if (!running) inputRef.current?.focus();
  }, [running]);

  useEffect(() => () => abort.current?.abort(), []);

  const reset = useCallback(() => {
    abort.current?.abort();
    setMsgs([]);
    setError(null);
    sessionStore.set("");
  }, []);

  const send = useCallback(async () => {
    const message = text.trim();
    if (!message || running || !cwd) return;
    setText("");
    setError(null);
    setRunning(true);
    const nextId = () => ++seq.current;
    setMsgs((m) => [...m, { id: nextId(), kind: "you", text: message }]);
    const ac = new AbortController();
    abort.current = ac;
    try {
      const res = await fetch("/api/jarvis/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message,
          sessionId: sessionStore.get() || undefined,
          cwd,
          challenge: challengeStore.get() === "on",
        }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) throw new Error(`request failed (${res.status})`);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        let nl = buf.indexOf("\n");
        while (nl >= 0) {
          const line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          nl = buf.indexOf("\n");
          if (!line.trim()) continue;
          let ev: Ev;
          try {
            ev = JSON.parse(line) as Ev;
          } catch {
            continue;
          }
          if (ev.type === "session" && ev.id) sessionStore.set(ev.id);
          else if (ev.type === "text" && ev.text) {
            const t = ev.text;
            setMsgs((m) => [...m, { id: nextId(), kind: "jarvis", text: t }]);
          } else if (ev.type === "tool") {
            const t = `${(ev.name ?? "").toLowerCase()} ${shorten(ev.target ?? "", cwd)}`.trim();
            setMsgs((m) => [...m, { id: nextId(), kind: "tool", text: t }]);
          } else if (ev.type === "error") setError(ev.message ?? "error");
        }
      }
    } catch (e) {
      if (!ac.signal.aborted) setError(e instanceof Error ? e.message : "error");
    } finally {
      setRunning(false);
      abort.current = null;
    }
  }, [text, running, cwd]);

  const resumedOnly = !!sessionId && msgs.length === 0;

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[12px]">
        <select
          aria-label="Folder"
          value={cwd}
          disabled={running}
          onChange={(e) => {
            setFolder(e.target.value);
            reset();
          }}
          className="max-w-[200px] border-0 bg-transparent p-0 text-ink"
        >
          {folders.map((f) => (
            <option key={f.path} value={f.path}>
              {f.name}
            </option>
          ))}
        </select>
        <span className="flex items-center gap-1" role="group" aria-label="Challenge mode">
          <span className="text-muted">challenge</span>
          <button
            type="button"
            aria-pressed={challenge === "on"}
            onClick={() => challengeStore.set("on")}
            className={`j-hover ${challenge === "on" ? "text-ink" : "text-muted"}`}
          >
            on
          </button>
          <span aria-hidden className="text-faint">
            /
          </span>
          <button
            type="button"
            aria-pressed={challenge === "off"}
            onClick={() => challengeStore.set("off")}
            className={`j-hover ${challenge === "off" ? "text-ink" : "text-muted"}`}
          >
            off
          </button>
        </span>
        <button type="button" onClick={reset} className="j-hover text-muted">
          new chat
        </button>
      </div>

      <div ref={streamRef} className="mt-5 min-h-0 flex-1 overflow-y-auto pr-2">
        {resumedOnly ? <p className="font-mono text-[12px] text-muted">resumed session</p> : null}
        {msgs.map((m) =>
          m.kind === "tool" ? (
            <p key={m.id} className="mt-2 truncate font-mono text-[12px] text-faint">
              {m.text}
            </p>
          ) : (
            <div key={m.id} className="mt-5 first:mt-0">
              <p className={label}>{m.kind === "you" ? "You" : "Jarvis"}</p>
              <p className="mt-1 text-[17px] leading-[26px] whitespace-pre-wrap">{m.text}</p>
            </div>
          ),
        )}
        {running ? (
          <p className="mt-4 flex gap-4 font-mono text-[12px] text-muted">
            <span>thinking</span>
            <button type="button" onClick={() => abort.current?.abort()} className="j-hover">
              stop
            </button>
          </p>
        ) : null}
        {error ? <p className="mt-4 font-mono text-[12px] text-muted">{error}</p> : null}
      </div>

      <textarea
        ref={inputRef}
        value={text}
        rows={3}
        disabled={running}
        aria-label="Message"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void send();
          }
        }}
        className="mt-4 w-full shrink-0 resize-none border border-line bg-surface p-3 text-[17px] leading-[26px] outline-none focus:border-ink disabled:opacity-60"
      />
    </>
  );
}
