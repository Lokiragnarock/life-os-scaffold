// Pure parsing and serialising for Homebase project cards (see docs/CARDS.md).
// No file or database access here. Line endings are detected and preserved.
import { randomInt } from "node:crypto";

export type Eol = "\n" | "\r\n";

export interface ParsedPhase {
  idx: number;
  name: string;
  done: boolean;
  line: number;
}

export interface ParsedTask {
  line: number;
  indent: string;
  id: string | null; // block id without "^", e.g. "t-a1b2c3"
  done: boolean;
  title: string;
  phase: number | null;
  due: string | null;
  estMin: number | null;
  core: string | null;
  today: string | null;
  parent: number | null; // index into ParsedCard.tasks
}

export interface ParsedNote {
  line: number;
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  time: string | null; // HH:MM
  body: string;
}

export interface ParsedCard {
  eol: Eol;
  lines: string[];
  frontmatter: Record<string, string>;
  title: string | null;
  phases: ParsedPhase[];
  tasks: ParsedTask[];
  mindmapList: string;
  notes: ParsedNote[];
}

export interface TaskLineSpec {
  indent?: string;
  done: boolean;
  title: string;
  phase?: number | null;
  due?: string | null;
  estMin?: number | null;
  core?: string | null;
  today?: string | null;
  id?: string | null;
}

const ID_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const ID_RE = /(?:^|\s)\^(t-[a-z0-9]{6})\s*$/;
const TASK_RE = /^([ \t]*)- \[([ xX])\][ \t]+(.*)$/;
const PHASE_RE = /^\s*(\d+)\.\s+\[([ xX])\]\s*(.*)$/;
const NOTE_RE = /^-\s+(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?:\s*(.*)$/;
const FIELD_RE = /\[(phase|due|est|core|today)::\s*([^\]]*?)\s*\]/g;

// ---------- lines ----------

export function detectEol(text: string): Eol {
  return text.includes("\r\n") ? "\r\n" : "\n";
}

export function splitLines(text: string): string[] {
  return text.split(/\r?\n/);
}

export function joinLines(lines: string[], eol: Eol): string {
  return lines.join(eol);
}

// ---------- sections ----------

export interface Section {
  heading: number; // line index of the "## Name" line
  start: number; // first content line
  end: number; // exclusive; index of next "## " heading or lines.length
}

function frontmatterEnd(lines: string[]): number {
  if (lines[0]?.trim() !== "---") return -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") return i;
  }
  return -1;
}

export function findSection(lines: string[], name: string): Section | null {
  const want = name.trim().toLowerCase();
  let i = frontmatterEnd(lines) + 1;
  for (; i < lines.length; i++) {
    const m = /^##\s+(.*?)\s*$/.exec(lines[i]);
    if (m && m[1].toLowerCase() === want) break;
  }
  if (i >= lines.length) return null;
  let end = i + 1;
  while (end < lines.length && !/^##\s/.test(lines[end])) end++;
  return { heading: i, start: i + 1, end };
}

// ---------- frontmatter ----------

export function parseFrontmatter(lines: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  const end = frontmatterEnd(lines);
  if (end < 0) return out;
  for (let i = 1; i < end; i++) {
    const m = /^([A-Za-z_][\w-]*):(.*)$/.exec(lines[i]);
    if (!m) continue;
    let v = m[2].replace(/(^|\s)#(\s.*|)$/, "").trim();
    if (v.length >= 2 && /^(["']).*\1$/.test(v)) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

// ---------- tasks ----------

function nullIfEmpty(v: string | undefined): string | null {
  if (v === undefined) return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function toInt(v: string | undefined): number | null {
  const t = nullIfEmpty(v);
  if (t === null || !/^\d+$/.test(t)) return null;
  return parseInt(t, 10);
}

export function parseTaskLine(
  line: string,
): Omit<ParsedTask, "line" | "parent"> | null {
  const m = TASK_RE.exec(line);
  if (!m) return null;
  let rest = m[3];
  let id: string | null = null;
  const idm = ID_RE.exec(rest);
  if (idm) {
    id = idm[1];
    rest = rest.slice(0, idm.index);
  }
  const f: Record<string, string> = {};
  rest = rest.replace(FIELD_RE, (_all, k: string, v: string) => {
    f[k] = v;
    return "";
  });
  const title = rest.replace(/\s+/g, " ").trim();
  if (!title) return null;
  const due = nullIfEmpty(f.due);
  return {
    indent: m[1],
    id,
    done: m[2] !== " ",
    title,
    phase: toInt(f.phase),
    due: due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
    estMin: toInt(f.est),
    core: nullIfEmpty(f.core),
    today: nullIfEmpty(f.today),
  };
}

export function serialiseTaskLine(s: TaskLineSpec): string {
  const clean = (v: string) => v.replace(/\s+/g, " ").replace(/[\[\]]/g, "").trim();
  let out = `${s.indent ?? ""}- [${s.done ? "x" : " "}] ${clean(s.title)}`;
  if (s.phase != null) out += ` [phase:: ${s.phase}]`;
  if (s.due) out += ` [due:: ${s.due}]`;
  if (s.estMin != null) out += ` [est:: ${s.estMin}]`;
  if (s.core) out += ` [core:: ${clean(s.core)}]`;
  if (s.today) out += ` [today:: ${clean(s.today)}]`;
  if (s.id) out += ` ^${s.id}`;
  return out;
}

export function setCheckbox(line: string, done: boolean): string {
  return line.replace(/^([ \t]*- \[)[ xX](\])/, `$1${done ? "x" : " "}$2`);
}

// ---------- notes ----------

export function parseNoteLine(
  line: string,
): Omit<ParsedNote, "line"> | null {
  const m = NOTE_RE.exec(line);
  if (!m) return null;
  const body = m[3].replace(/\s+/g, " ").trim();
  if (!body) return null;
  return { date: m[1], time: m[2] ?? null, body };
}

export function serialiseNoteLine(
  date: string,
  time: string | null,
  body: string,
): string {
  return `- ${date}${time ? " " + time : ""}: ${body.replace(/\s+/g, " ").trim()}`;
}

export function normaliseBody(body: string): string {
  return body.replace(/\s+/g, " ").trim();
}

const IST = "Asia/Kolkata";

export function formatIst(d: Date): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)!.value;
  return {
    date: `${g("year")}-${g("month")}-${g("day")}`,
    time: `${g("hour")}:${g("minute")}`,
  };
}

export function istToDate(date: string, time: string | null): Date {
  return new Date(`${date}T${time ?? "00:00"}:00+05:30`);
}

// ---------- card ----------

export function parseCard(text: string): ParsedCard {
  const eol = detectEol(text);
  const lines = splitLines(text);
  const frontmatter = parseFrontmatter(lines);

  let title: string | null = null;
  for (let i = frontmatterEnd(lines) + 1; i < lines.length; i++) {
    if (/^##\s/.test(lines[i])) break;
    const m = /^#\s+(.+?)\s*$/.exec(lines[i]);
    if (m) {
      title = m[1];
      break;
    }
  }

  const phases: ParsedPhase[] = [];
  const ps = findSection(lines, "Phases");
  if (ps) {
    for (let i = ps.start; i < ps.end; i++) {
      const m = PHASE_RE.exec(lines[i]);
      if (!m || !m[3].trim()) continue;
      phases.push({
        idx: parseInt(m[1], 10),
        name: m[3].trim(),
        done: m[2] !== " ",
        line: i,
      });
    }
  }

  const tasks: ParsedTask[] = [];
  const ts = findSection(lines, "Tasks");
  if (ts) {
    let lastTop = -1;
    for (let i = ts.start; i < ts.end; i++) {
      const p = parseTaskLine(lines[i]);
      if (!p) continue;
      const isChild = p.indent.length > 0 && lastTop >= 0;
      tasks.push({ ...p, line: i, parent: isChild ? lastTop : null });
      if (!isChild) lastTop = tasks.length - 1;
    }
  }

  let mindmapList = "";
  const ms = findSection(lines, "Mind map");
  if (ms) {
    let a = ms.start;
    let b = ms.end;
    while (a < b && lines[a].trim() === "") a++;
    while (b > a && lines[b - 1].trim() === "") b--;
    mindmapList = lines.slice(a, b).join("\n");
  }

  const notes: ParsedNote[] = [];
  const ns = findSection(lines, "Running notes");
  if (ns) {
    for (let i = ns.start; i < ns.end; i++) {
      const p = parseNoteLine(lines[i]);
      if (p) notes.push({ ...p, line: i });
    }
  }

  return { eol, lines, frontmatter, title, phases, tasks, mindmapList, notes };
}

export function buildMindmap(title: string, list: string): string {
  return list ? `# ${title}\n${list}` : `# ${title}`;
}

// ---------- ids ----------

export function newTaskId(
  taken: Set<string>,
  rng: (n: number) => number = randomInt,
): string {
  for (;;) {
    let s = "";
    for (let i = 0; i < 6; i++) s += ID_ALPHABET[rng(36)];
    const id = `t-${s}`;
    if (!taken.has(id)) {
      taken.add(id);
      return id;
    }
  }
}

// Adds a "^t-xxxxxx" id to every task line that lacks one (or repeats an id
// already used earlier in the file). `used` holds ids taken elsewhere and is
// extended with every id assigned here.
export function ensureTaskIds(
  text: string,
  used: Set<string> = new Set(),
  rng?: (n: number) => number,
): { text: string; added: number } {
  const card = parseCard(text);
  const lines = card.lines.slice();
  const seen = new Set<string>();
  let added = 0;
  for (const t of card.tasks) {
    if (t.id && !seen.has(t.id)) {
      seen.add(t.id);
      used.add(t.id);
      continue;
    }
    let line = lines[t.line];
    if (t.id) line = line.replace(ID_RE, "");
    const taken = new Set([...used, ...seen]);
    const id = newTaskId(taken, rng);
    used.add(id);
    seen.add(id);
    lines[t.line] = line.replace(/\s+$/, "") + ` ^${id}`;
    added++;
  }
  return { text: added ? joinLines(lines, card.eol) : text, added };
}

// ---------- edits that keep untouched lines byte for byte ----------

export function setCheckboxes(
  text: string,
  byLine: Map<number, boolean>,
): string {
  if (byLine.size === 0) return text;
  const eol = detectEol(text);
  const lines = splitLines(text);
  for (const [i, done] of byLine) lines[i] = setCheckbox(lines[i], done);
  return joinLines(lines, eol);
}

function ensureSection(lines: string[], name: string): Section {
  let s = findSection(lines, name);
  if (!s) {
    while (lines.length && lines[lines.length - 1] === "") lines.pop();
    lines.push("", `## ${name}`);
    s = findSection(lines, name)!;
  }
  return s;
}

function lastNonBlank(lines: string[], from: number, to: number): number {
  let i = to - 1;
  while (i >= from && lines[i].trim() === "") i--;
  return i;
}

export function insertLinesAtSectionEnd(
  text: string,
  section: string,
  newLines: string[],
): string {
  if (newLines.length === 0) return text;
  const eol = detectEol(text);
  const lines = splitLines(text);
  const s = ensureSection(lines, section);
  const last = lastNonBlank(lines, s.start, s.end);
  const at = last >= s.start ? last + 1 : s.heading + 1;
  lines.splice(at, 0, ...newLines);
  return joinLines(lines, eol);
}

export function insertLinesAtSectionTop(
  text: string,
  section: string,
  newLines: string[],
): string {
  if (newLines.length === 0) return text;
  const eol = detectEol(text);
  const lines = splitLines(text);
  const s = ensureSection(lines, section);
  lines.splice(s.heading + 1, 0, ...newLines);
  return joinLines(lines, eol);
}

// Inserts lines right after the parent task's block (parent plus its children).
export function insertAfterTaskBlock(
  text: string,
  parentId: string,
  newLines: string[],
): string {
  const card = parseCard(text);
  const pi = card.tasks.findIndex((t) => t.id === parentId);
  if (pi < 0) return insertLinesAtSectionEnd(text, "Tasks", newLines);
  let lastLine = card.tasks[pi].line;
  for (const t of card.tasks) if (t.parent === pi) lastLine = Math.max(lastLine, t.line);
  const lines = card.lines.slice();
  lines.splice(lastLine + 1, 0, ...newLines);
  return joinLines(lines, card.eol);
}
