// Jarvis tab, server side. Local only: reads Claude Code transcripts and runs the Claude CLI headless.
// No "server-only" import here so the pure parts stay testable with tsx; only route handlers and data.ts use it.
import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { todayIST } from "./dates";

// ---------- gate ----------

export function jarvisEnabled(): boolean {
  return (
    process.env.NEXT_PUBLIC_HOMEBASE_JARVIS === "1" &&
    process.env.NODE_ENV !== "production" &&
    !process.env.VERCEL
  );
}

// ---------- private folder deny list ----------

/** Path fragments the tab must never read, from JARVIS_DENY (semicolon separated, e.g. "private/vault; client-x"). */
const denyList = () =>
  (process.env.JARVIS_DENY ?? "")
    .split(";")
    .map((d) => d.trim().replace(/\\/g, "/").toLowerCase())
    .filter(Boolean);

/** True when a real path touches a private folder. Case-insensitive, either slash style. */
export function isDenied(p: string): boolean {
  const n = p.replace(/\\/g, "/").toLowerCase();
  return denyList().some((d) => n.includes(d));
}

/** Transcript folder names are encoded paths (`D--Dir-Sub`), so compare with separators as dashes. */
export function isDeniedEncoded(name: string): boolean {
  const n = name.toLowerCase();
  return denyList().some((d) => n.includes(d.replace(/[^a-z0-9]/g, "-")));
}

// ---------- transcript parsing (pure) ----------

export type SessionAcc = {
  cwd: string | null;
  customTitle: string | null;
  summary: string | null;
  firstUser: string | null;
  tools: number;
  /** First `entrypoint` seen; `sdk-cli` marks a headless `claude -p` run, such as this tab's own chats. */
  entrypoint: string | null;
};

export const newAcc = (): SessionAcc => ({
  entrypoint: null,
  cwd: null,
  customTitle: null,
  summary: null,
  firstUser: null,
  tools: 0,
});

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Text of a user message whose content is a string or an array of blocks. */
export function userText(content: unknown): string | null {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    for (const b of content) {
      if (isObj(b) && b.type === "text" && typeof b.text === "string") return b.text;
    }
  }
  return null;
}

const oneLine = (s: string, max: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** Fold one parsed transcript line into the accumulator. */
export function accumulate(acc: SessionAcc, o: unknown): void {
  if (!isObj(o)) return;
  if (acc.cwd === null && typeof o.cwd === "string" && o.cwd) acc.cwd = o.cwd;
  if (acc.entrypoint === null && typeof o.entrypoint === "string") acc.entrypoint = o.entrypoint;
  if (o.type === "custom-title" && typeof o.customTitle === "string") acc.customTitle = o.customTitle;
  else if (o.type === "summary" && typeof o.summary === "string") acc.summary = o.summary;
  else if (o.type === "user" && acc.firstUser === null && isObj(o.message)) {
    const t = userText(o.message.content);
    if (t && !t.trimStart().startsWith("<") && t.trim()) acc.firstUser = t;
  } else if (o.type === "assistant" && isObj(o.message) && Array.isArray(o.message.content)) {
    for (const b of o.message.content) if (isObj(b) && b.type === "tool_use") acc.tools++;
  }
}

export function accTitle(acc: SessionAcc): string {
  const t = acc.customTitle || acc.summary || acc.firstUser || "";
  return oneLine(t, 80);
}

// ---------- stream-json to NDJSON events (pure) ----------

export type JarvisEvent =
  | { type: "session"; id: string }
  | { type: "text"; text: string }
  | { type: "tool"; name: string; target: string }
  | { type: "done" }
  | { type: "error"; message: string };

export function mapStreamLine(line: string): JarvisEvent[] {
  let o: unknown;
  try {
    o = JSON.parse(line);
  } catch {
    return [];
  }
  if (!isObj(o)) return [];
  if (o.type === "system" && o.subtype === "init" && typeof o.session_id === "string") {
    return [{ type: "session", id: o.session_id }];
  }
  if (o.type === "assistant" && isObj(o.message) && Array.isArray(o.message.content)) {
    const out: JarvisEvent[] = [];
    for (const b of o.message.content) {
      if (!isObj(b)) continue;
      if (b.type === "text" && typeof b.text === "string" && b.text) {
        out.push({ type: "text", text: b.text });
      } else if (b.type === "tool_use" && typeof b.name === "string") {
        const input = isObj(b.input) ? b.input : {};
        const target = [input.file_path, input.path, input.pattern].find(
          (v): v is string => typeof v === "string",
        );
        out.push({ type: "tool", name: b.name, target: target ?? "" });
      }
    }
    return out;
  }
  if (o.type === "result") {
    if (o.is_error === true) {
      return [{ type: "error", message: typeof o.result === "string" && o.result ? o.result : "claude failed" }];
    }
    return [{ type: "done" }];
  }
  return [];
}

// ---------- today ----------

export type JarvisSession = {
  id: string;
  folder: string;
  name: string;
  title: string;
  time: string;
  tools: number;
};
export type JarvisCommit = { time: string; repo: string; subject: string };
export type JarvisFolder = { path: string; name: string };
export type JarvisToday = {
  sessions: JarvisSession[];
  commits: JarvisCommit[];
  folders: JarvisFolder[];
  totalTools: number;
};

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const baseName = (p: string) => p.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || p;
const normPath = (p: string) => p.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();

export function homebaseDir(): string {
  return process.cwd();
}

const MAX_FILES = 40;

async function readSession(file: string): Promise<SessionAcc | null> {
  const acc = newAcc();
  const rl = readline.createInterface({
    input: fs.createReadStream(file, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });
  let denied = false;
  try {
    for await (const line of rl) {
      if (!line) continue;
      let o: unknown;
      try {
        o = JSON.parse(line);
      } catch {
        continue;
      }
      const hadCwd = acc.cwd !== null;
      accumulate(acc, o);
      if (!hadCwd && acc.cwd !== null && isDenied(acc.cwd)) {
        denied = true;
        break;
      }
    }
  } catch {
    return null;
  } finally {
    rl.close();
  }
  return denied ? null : acc;
}

function gitLast(dir: string): Promise<{ iso: string; subject: string } | null> {
  return new Promise((resolve) => {
    execFile(
      "git",
      ["-C", dir, "log", "-1", "--format=%cI%x09%s"],
      { timeout: 3000, windowsHide: true },
      (err, stdout) => {
        if (err) return resolve(null);
        const [iso, ...rest] = stdout.trim().split("\t");
        if (!iso) return resolve(null);
        resolve({ iso, subject: rest.join("\t") });
      },
    );
  });
}

export async function getJarvisToday(): Promise<JarvisToday> {
  const root = path.join(os.homedir(), ".claude", "projects");
  const today = todayIST();
  const files: { file: string; id: string; mtime: number }[] = [];
  let dirs: string[] = [];
  try {
    dirs = fs.readdirSync(root);
  } catch {}
  for (const d of dirs) {
    if (isDeniedEncoded(d)) continue;
    let names: string[] = [];
    try {
      names = fs.readdirSync(path.join(root, d));
    } catch {
      continue;
    }
    for (const n of names) {
      if (!n.endsWith(".jsonl")) continue;
      const file = path.join(root, d, n);
      try {
        const st = fs.statSync(file);
        if (st.isFile() && todayIST(new Date(st.mtimeMs)) === today) {
          files.push({ file, id: n.slice(0, -6), mtime: st.mtimeMs });
        }
      } catch {}
    }
  }
  files.sort((a, b) => b.mtime - a.mtime);

  const sessions: JarvisSession[] = [];
  for (const f of files.slice(0, MAX_FILES)) {
    const acc = await readSession(f.file);
    if (!acc || !acc.cwd || acc.entrypoint === "sdk-cli") continue;
    sessions.push({
      id: f.id,
      folder: acc.cwd,
      name: baseName(acc.cwd),
      title: accTitle(acc),
      time: timeFmt.format(new Date(f.mtime)),
      tools: acc.tools,
    });
  }

  const folders: JarvisFolder[] = [{ path: homebaseDir(), name: baseName(homebaseDir()) }];
  const seen = new Set([normPath(homebaseDir())]);
  for (const s of sessions) {
    const k = normPath(s.folder);
    if (seen.has(k)) continue;
    seen.add(k);
    folders.push({ path: s.folder, name: s.name });
  }

  const commits: JarvisCommit[] = [];
  const repos = new Set<string>();
  for (const s of sessions) {
    const k = normPath(s.folder);
    if (repos.has(k)) continue;
    repos.add(k);
    if (isDenied(s.folder)) continue;
    const c = await gitLast(s.folder);
    if (!c) continue;
    const when = new Date(c.iso);
    if (Number.isNaN(when.getTime()) || todayIST(when) !== today) continue;
    commits.push({ time: timeFmt.format(when), repo: s.name, subject: c.subject });
  }
  commits.sort((a, b) => b.time.localeCompare(a.time));

  return { sessions, commits, folders, totalTools: sessions.reduce((n, s) => n + s.tools, 0) };
}

// ---------- chat ----------

/** Optional markdown file describing how the assistant should speak. */
const VOICE_FILE = process.env.JARVIS_VOICE_FILE?.trim() ?? "";

export const CHALLENGE_BLOCK =
  "Challenge mode. Think with the user, not for them. Before giving any answer, ask what they think and why. Ask one question at a time. Point out the weakest assumption in what they say. Give your own answer only after they have committed to one, and then compare the two plainly.";

const privacyBlock = () => {
  const deny = denyList();
  const rule = deny.length ? `Hard rule: never read, list or search any path containing ${deny.join(", ")}. ` : "";
  return `${rule}You are read-only; you have Read, Grep and Glob only.`;
};

let claudeBin: string | null | undefined;

function newestUnder(root: string): string | null {
  let best: { p: string; m: number } | null = null;
  const ls = (d: string) => {
    try {
      return fs.readdirSync(d);
    } catch {
      return [];
    }
  };
  for (const a of ls(root)) {
    const cc = path.join(root, a, "claude-code");
    for (const ver of ls(cc)) {
      for (const hash of ls(path.join(cc, ver))) {
        const exe = path.join(cc, ver, hash, "claude.exe");
        try {
          const m = fs.statSync(exe).mtimeMs;
          if (!best || m > best.m) best = { p: exe, m };
        } catch {}
      }
    }
  }
  return best?.p ?? null;
}

export function resolveClaudeBin(): string | null {
  const env = process.env.JARVIS_CLAUDE_BIN?.trim();
  if (env) return env;
  if (claudeBin !== undefined) return claudeBin;
  const local = process.env.LOCALAPPDATA;
  claudeBin = local ? newestUnder(path.join(local, "Claude-Data")) : null;
  return claudeBin;
}

let briefCache: { at: number; text: Promise<string> } | null = null;

function runBrief(): Promise<string> {
  const cwd = homebaseDir();
  const cli = path.join(cwd, "node_modules", "tsx", "dist", "cli.mjs");
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [cli, "scripts/brief.ts"],
      { cwd, timeout: 20_000, windowsHide: true, maxBuffer: 1 << 20 },
      (err, stdout) => resolve(err ? "" : stdout.trim()),
    );
  });
}

function brief(): Promise<string> {
  if (!briefCache || Date.now() - briefCache.at > 5 * 60_000) {
    briefCache = { at: Date.now(), text: runBrief() };
  }
  return briefCache.text;
}

const MAX_PROMPT = 24_000; // Windows command lines cap near 32k characters.

export async function buildPrompt(challenge: boolean): Promise<string> {
  let voice = "";
  try {
    voice = fs.readFileSync(/*turbopackIgnore: true*/ VOICE_FILE, "utf8").trim();
  } catch {}
  const parts = [voice, privacyBlock()];
  const b = await brief();
  if (b) parts.push(b);
  if (challenge) parts.push(CHALLENGE_BLOCK);
  let prompt = parts.filter(Boolean).join("\n\n");
  if (prompt.length > MAX_PROMPT) {
    // Trim the brief first, it is the least important part.
    const over = prompt.length - MAX_PROMPT;
    if (b) {
      const trimmed = b.slice(0, Math.max(0, b.length - over));
      prompt = parts
        .map((p) => (p === b ? trimmed : p))
        .filter(Boolean)
        .join("\n\n")
        .slice(0, MAX_PROMPT);
    } else prompt = prompt.slice(0, MAX_PROMPT);
  }
  return prompt;
}

/** The chat cwd must be the homebase folder or a folder from today's sessions, and never a denied path. */
export async function allowedCwd(cwd: string | undefined): Promise<string | null> {
  if (!cwd) return homebaseDir();
  if (isDenied(cwd)) return null;
  const today = await getJarvisToday();
  const k = normPath(cwd);
  const hit = today.folders.find((f) => normPath(f.path) === k);
  return hit && !isDenied(hit.path) ? hit.path : null;
}

const SESSION_ID = /^[A-Za-z0-9-]{8,64}$/;
export const validSessionId = (v: unknown): v is string => typeof v === "string" && SESSION_ID.test(v);

const enc = new TextEncoder();
const ndjson = (e: JarvisEvent) => enc.encode(`${JSON.stringify(e)}\n`);

export function chatStream(opts: {
  message: string;
  sessionId?: string;
  cwd: string;
  prompt: string;
  signal: AbortSignal;
}): ReadableStream<Uint8Array> {
  let kill = () => {};
  return new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const send = (e: JarvisEvent) => {
        if (!closed) controller.enqueue(ndjson(e));
      };
      const end = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {}
      };

      const bin = resolveClaudeBin();
      if (!bin) {
        send({ type: "error", message: "claude CLI not found, set JARVIS_CLAUDE_BIN" });
        end();
        return;
      }
      const message = opts.message.startsWith("-") ? `Message: ${opts.message}` : opts.message;
      const args = [
        "-p",
        message,
        "--output-format",
        "stream-json",
        "--verbose",
        "--tools",
        "Read",
        "Grep",
        "Glob",
        "--append-system-prompt",
        opts.prompt,
        "--model",
        process.env.JARVIS_MODEL?.trim() || "sonnet",
      ];
      if (opts.sessionId) args.push("--resume", opts.sessionId);

      const child = spawn(bin, args, {
        cwd: opts.cwd,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
      kill = () => {
        if (!child.killed) child.kill();
      };
      if (opts.signal.aborted) kill();
      else opts.signal.addEventListener("abort", kill, { once: true });

      let finished = false;
      let errText = "";
      child.stderr.on("data", (d: Buffer) => {
        errText = (errText + d.toString()).slice(-400);
      });
      const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
      rl.on("line", (line) => {
        for (const ev of mapStreamLine(line)) {
          if (ev.type === "done" || ev.type === "error") finished = true;
          send(ev);
        }
      });
      child.on("error", (e) => {
        finished = true;
        send({ type: "error", message: e.message });
        end();
      });
      child.on("close", () => {
        if (!finished && !opts.signal.aborted) {
          send({ type: "error", message: errText.trim() || "claude exited without a reply" });
        }
        end();
      });
    },
    cancel() {
      kill();
    },
  });
}
