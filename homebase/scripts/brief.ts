// Session briefing: prints a compact status snapshot for the Claude Code SessionStart hook.
// Usage: npm run brief. Never fails: every section is guarded and the exit code is always 0.
import { loadEnvConfig } from "@next/env";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { findSection, formatIst, parseCard, splitLines } from "./vault-parse";

loadEnvConfig(process.cwd());

// One or more card folders, separated by ";" (same setting as vault-sync).
const DIRS = (
  process.env.VAULT_HOMEBASE_DIR ??
  "cards"
)
  .split(";")
  .map((d) => d.trim())
  .filter(Boolean);
// Optional: a git repo whose newest snapshot commit should be recent.
const BACKUP_REPO = process.env.BRIEF_BACKUP_REPO?.trim() ?? "";
const DAY = 86_400_000;
const MAX_LINES = 8;

const out: string[] = [];
const emit = (s: string) => out.push(s);
const why = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).split("\n")[0].replace(/\s+/g, " ").slice(0, 80);
const clean = (s: string) => s.replace(/[\u2014\u2013]/g, "-");

function git(cwd: string, args: string[]): string {
  return execFileSync("git", ["-C", cwd, ...args], {
    encoding: "utf8",
    timeout: 3000,
    windowsHide: true,
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

function daysSince(d: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - d.getTime()) / DAY));
}

interface Card {
  slug: string;
  name: string;
  status: string;
  sort: number;
  smallest: string;
  nextShip: string;
  phasesDone: number;
  phasesTotal: number;
  firstUndone: string;
  openTop: number;
  totalTasks: number;
}

function sectionValue(lines: string[], section: string, label: string): string {
  const s = findSection(lines, section);
  if (!s) return "";
  const re = new RegExp("^\\s*(?:[-*]\\s+)?" + label + "\\s*:\\s*(.*)$", "i");
  for (let i = s.start; i < s.end; i++) {
    const m = re.exec(lines[i]);
    if (m) return m[1].trim();
  }
  return "";
}

function readCards(): Card[] {
  const cards: Card[] = [];
  const files = DIRS.flatMap((dir) =>
    fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
      .sort()
      .map((f) => path.join(dir, f)),
  );
  for (const f of files) {
    try {
      const text = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "");
      const card = parseCard(text);
      const fm = card.frontmatter;
      if (fm.type !== "project" || !fm.slug) continue;
      const lines = splitLines(text);
      const undone = card.phases.find((p) => !p.done);
      cards.push({
        slug: fm.slug,
        name: card.title ?? fm.slug,
        status: fm.status || "active",
        sort: /^-?\d+$/.test(fm.sort ?? "") ? parseInt(fm.sort, 10) : 0,
        smallest: sectionValue(lines, "Startup lens", "Smallest version worth shipping"),
        nextShip: sectionValue(lines, "Execution", "Next ship"),
        phasesDone: card.phases.filter((p) => p.done).length,
        phasesTotal: card.phases.length,
        firstUndone: undone?.name ?? "",
        openTop: card.tasks.filter((t) => t.parent === null && !t.done).length,
        totalTasks: card.tasks.length,
      });
    } catch {
      // skip unreadable card
    }
  }
  return cards;
}

const statusRank = (s: string) => (s === "active" ? 0 : s === "parked" ? 1 : 2);

interface DbProject {
  id: string;
  slug: string;
  name: string;
  status: string;
  sort: number;
  last_moved: Date;
  open_top: number;
  total_tasks: number;
  phases_total: number;
  phases_done: number;
  first_undone: string | null;
}

async function main() {
  const now = new Date();
  const ist = formatIst(now);
  const today = ist.date;
  emit(`HOMEBASE BRIEF ${ist.date} ${ist.time} IST`);

  // backup
  if (BACKUP_REPO) try {
    const iso = git(BACKUP_REPO, ["log", "-1", "--format=%cI", "--", "snapshots/snapshot-1.json"]);
    if (!iso) throw new Error("no snapshot commits");
    const d = new Date(iso);
    if (isNaN(d.getTime())) throw new Error("bad date");
    const n = daysSince(d, now);
    emit(`backup: snapshot ${formatIst(d).date} (${n}d old)${n >= 3 ? " STALE" : ""}`);
  } catch (e) {
    emit(`backup: unavailable: ${why(e)}`);
  }

  // git
  try {
    const cwd = process.cwd();
    const log = git(cwd, ["log", "-1", "--format=%cI|%s"]);
    const bar = log.indexOf("|");
    const d = new Date(log.slice(0, bar));
    const subject = log.slice(bar + 1);
    const status = git(cwd, ["status", "--porcelain"]);
    const k = status ? status.split(/\r?\n/).filter(Boolean).length : 0;
    emit(`git: ${formatIst(d).date} "${clean(subject)}", ${k} uncommitted files`);
  } catch (e) {
    emit(`git: unavailable: ${why(e)}`);
  }

  // cards (used for gaps and as DB fallback)
  let cards: Card[] = [];
  let cardsErr = "";
  try {
    cards = readCards();
  } catch (e) {
    cardsErr = why(e);
  }
  const cardBySlug = new Map(cards.map((c) => [c.slug, c]));

  // database
  let pool: Pool | null = null;
  let dbProjects: DbProject[] | null = null;
  try {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
      connectionTimeoutMillis: 4000,
      max: 1,
    });
    pool.on("error", () => {});
    const q = <T>(sql: string, params: unknown[] = []) =>
      pool!.query(sql, params).then((r) => r.rows as T[]);

    // today + overdue
    try {
      type T = { title: string; core: string | null; due: string | null; slug: string | null };
      const todayRows = await q<T>(
        `select t.title, t.core, t.due::text as due, p.slug
           from tasks t left join projects p on p.id = t.project_id
          where t.done_at is null and t.today is not null
          order by t.sort, t.created_at`,
      );
      emit(`today: ${todayRows.length} open`);
      for (const t of todayRows.slice(0, MAX_LINES)) {
        emit(`  - ${clean(t.title)} [${t.slug ?? "none"}]${t.core ? ` core: ${clean(t.core)}` : ""}`);
      }
      if (todayRows.length > MAX_LINES) emit(`  - ... ${todayRows.length - MAX_LINES} more`);

      const over = await q<T>(
        `select t.title, t.due::text as due, p.slug
           from tasks t left join projects p on p.id = t.project_id
          where t.done_at is null and t.due is not null and t.due < $1::date
          order by t.due, t.sort`,
        [today],
      );
      emit(`overdue: ${over.length}`);
      for (const t of over.slice(0, MAX_LINES)) {
        emit(`  - ${clean(t.title)} due ${t.due} [${t.slug ?? "none"}]`);
      }
      if (over.length > MAX_LINES) emit(`  - ... ${over.length - MAX_LINES} more`);
    } catch (e) {
      emit(`today: unavailable: ${why(e)}`);
      emit(`overdue: unavailable: ${why(e)}`);
    }

    // projects
    try {
      dbProjects = await q<DbProject>(
        `select p.id, p.slug, p.name, p.status, p.sort,
           greatest(
             p.updated_at,
             coalesce((select max(greatest(t.updated_at, coalesce(t.done_at, t.updated_at))) from tasks t where t.project_id = p.id), p.updated_at),
             coalesce((select max(n.created_at) from notes n where n.project_id = p.id), p.updated_at),
             coalesce((select max(ph.done_at) from phases ph where ph.project_id = p.id), p.updated_at)
           ) as last_moved,
           (select count(*)::int from tasks t where t.project_id = p.id and t.parent_id is null and t.done_at is null) as open_top,
           (select count(*)::int from tasks t where t.project_id = p.id) as total_tasks,
           (select count(*)::int from phases ph where ph.project_id = p.id) as phases_total,
           (select count(*)::int from phases ph where ph.project_id = p.id and ph.done_at is not null) as phases_done,
           (select ph.name from phases ph where ph.project_id = p.id and ph.done_at is null order by ph.idx limit 1) as first_undone
         from projects p
         order by case p.status when 'active' then 0 when 'parked' then 1 else 2 end, p.sort, p.name`,
      );
    } catch (e) {
      emit(`projects: unavailable: ${why(e)}`);
    }
  } catch (e) {
    emit(`today: unavailable: ${why(e)}`);
    emit(`overdue: unavailable: ${why(e)}`);
  } finally {
    if (pool) await pool.end().catch(() => {});
  }

  const gaps: string[] = [];
  const gapFor = (
    slug: string,
    status: string,
    smallest: boolean,
    ship: boolean,
    openTop: number,
    total: number,
  ) => {
    if (status !== "active") return;
    const g: string[] = [];
    if (!smallest) g.push("no smallest version");
    if (!ship) g.push("no next ship date");
    if (total === 0 || openTop === 0) g.push("no tasks");
    if (g.length) gaps.push(`  - ${slug}: ${g.join(" | ")}`);
  };
  const projLine = (
    name: string,
    status: string,
    done: number,
    total: number,
    firstUndone: string,
    openTop: number,
    ship: string,
    tail: string,
  ) => {
    const i = total === 0 ? 0 : Math.min(done + 1, total);
    const nm = total === 0 ? "none" : firstUndone || "all done";
    return `  - ${clean(name)} (${status}) phase ${i}/${total} "${clean(nm)}", ${openTop} open tasks, next ship: ${ship ? clean(ship) : "MISSING"}${tail}`;
  };

  if (dbProjects) {
    emit("projects:");
    for (const p of dbProjects) {
      const c = cardBySlug.get(p.slug);
      const n = daysSince(new Date(p.last_moved), now);
      emit(
        projLine(
          p.name,
          p.status,
          p.phases_done,
          p.phases_total,
          p.first_undone ?? "",
          p.open_top,
          c?.nextShip ?? "",
          `, last moved ${n}d ago${n >= 14 ? " STALLED" : ""}`,
        ),
      );
      gapFor(p.slug, p.status, !!c?.smallest, !!c?.nextShip, p.open_top, p.total_tasks);
    }
    if (dbProjects.length === 0) emit("  - none");
  } else if (cards.length) {
    emit("projects (cards only):");
    const sorted = [...cards].sort(
      (a, b) => statusRank(a.status) - statusRank(b.status) || a.sort - b.sort,
    );
    for (const c of sorted) {
      emit(
        projLine(c.name, c.status, c.phasesDone, c.phasesTotal, c.firstUndone, c.openTop, c.nextShip, " (cards only)"),
      );
      gapFor(c.slug, c.status, !!c.smallest, !!c.nextShip, c.openTop, c.totalTasks);
    }
  } else {
    emit(`projects: unavailable: ${cardsErr || "no cards found"}`);
  }

  emit("gaps:");
  if (gaps.length) for (const g of gaps) emit(g);
  else emit("  - none");

}

// Hard stop so the hook never hangs.
const guard = new Promise<void>((resolve) => setTimeout(resolve, 8000));
Promise.race([main(), guard])
  .catch((e) => emit(`brief: unavailable: ${why(e)}`))
  .finally(() => {
    console.log(out.join("\n"));
    process.exit(0);
  });
