// Vault sync: Homebase project cards <-> Neon. See docs/CARDS.md.
// Usage: npx tsx scripts/vault-sync.ts [--dry-run]
import { loadEnvConfig } from "@next/env";
import fs from "node:fs";
import path from "node:path";
import { Pool, type PoolClient } from "pg";
import {
  buildMindmap,
  ensureTaskIds,
  formatIst,
  insertAfterTaskBlock,
  insertLinesAtSectionEnd,
  insertLinesAtSectionTop,
  istToDate,
  newTaskId,
  normaliseBody,
  parseCard,
  serialiseNoteLine,
  serialiseTaskLine,
  setCheckboxes,
} from "./vault-parse";

loadEnvConfig(process.cwd());

// One or more card folders, separated by ";". Only files whose frontmatter says
// type: project are synced, so a folder may also hold other notes.
const DIRS = (
  process.env.VAULT_HOMEBASE_DIR ??
  "cards"
)
  .split(";")
  .map((d) => d.trim())
  .filter(Boolean);
const DIR = DIRS.join("; ");
const isProjectCard = (file: string) =>
  /^\uFEFF?---\r?\n[\s\S]*?^type:\s*project\s*$/m.test(fs.readFileSync(file, "utf8").slice(0, 2000));
const STATUSES = new Set(["active", "parked", "done"]);

interface Stats {
  slug: string;
  phases: number;
  tasksNew: number;
  tasksUpd: number;
  notes: number;
  fileUpdated: boolean;
  details: string[];
  warnings: string[];
}

interface DbTask {
  id: string;
  parent_id: string | null;
  project_id: string | null;
  phase_id: string | null;
  title: string;
  core: string | null;
  today: string | null;
  due: string | null;
  est_min: number | null;
  done_at: Date | null;
  vault_ref: string | null;
  sort: number;
}

const TASK_COLS =
  "id, parent_id, project_id, phase_id, title, core, today, due::text as due, est_min, done_at, vault_ref, sort";

async function syncFile(
  client: PoolClient,
  file: string,
  dryRun: boolean,
  usedRefs: Set<string>,
): Promise<Stats> {
  const raw = fs.readFileSync(file, "utf8");
  const bom = raw.startsWith("\uFEFF") ? "\uFEFF" : "";
  const original = bom ? raw.slice(1) : raw;

  const withIds = ensureTaskIds(original, usedRefs);
  let text = withIds.text;
  const card = parseCard(text);
  const fm = card.frontmatter;

  if (fm.type !== "project") throw new Error("frontmatter type is not 'project'");
  if (!fm.slug) throw new Error("frontmatter slug is missing");
  if (!card.title) throw new Error("no H1 title");
  const status = fm.status || "active";
  if (!STATUSES.has(status)) throw new Error(`bad status '${status}'`);

  const slug = fm.slug;
  const st: Stats = {
    slug,
    phases: card.phases.length,
    tasksNew: 0,
    tasksUpd: 0,
    notes: 0,
    fileUpdated: false,
    details: [],
    warnings: [],
  };
  if (withIds.added) st.details.push(`assigned ${withIds.added} task id(s) in the card`);

  const sort = /^-?\d+$/.test(fm.sort ?? "") ? parseInt(fm.sort, 10) : 0;
  const goal = fm.goal ? fm.goal : null;
  const slQuest = fm.sl_quest ? fm.sl_quest : null;
  const mindmap = buildMindmap(card.title, card.mindmapList);
  const vaultPath = path.resolve(file).replace(/\\/g, "/");

  await client.query("begin");
  try {
    // ---- project ----
    const pr = await client.query(
      "select id, name, status, sort, goal, sl_quest_id, mindmap, vault_path from projects where slug = $1",
      [slug],
    );
    let projectId: string;
    if (pr.rows.length === 0) {
      const ins = await client.query(
        `insert into projects (slug, name, status, sort, goal, sl_quest_id, mindmap, vault_path)
         values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
        [slug, card.title, status, sort, goal, slQuest, mindmap, vaultPath],
      );
      projectId = ins.rows[0].id;
      st.details.push("project created");
    } else {
      const p = pr.rows[0];
      projectId = p.id;
      if (
        p.name !== card.title ||
        p.status !== status ||
        p.sort !== sort ||
        (p.goal ?? null) !== goal ||
        (p.sl_quest_id ?? null) !== slQuest ||
        p.mindmap !== mindmap ||
        p.vault_path !== vaultPath
      ) {
        await client.query(
          `update projects set name=$2, status=$3, sort=$4, goal=$5, sl_quest_id=$6,
             mindmap=$7, vault_path=$8, updated_at=now() where id=$1`,
          [projectId, card.title, status, sort, goal, slQuest, mindmap, vaultPath],
        );
        st.details.push("project fields updated");
      }
    }

    // ---- phases ----
    const dbPhases = (
      await client.query(
        "select id, idx, name, done_at from phases where project_id = $1",
        [projectId],
      )
    ).rows as { id: string; idx: number; name: string; done_at: Date | null }[];
    const phaseByIdx = new Map(dbPhases.map((p) => [p.idx, p]));
    const phaseIdByIdx = new Map<number, string>();
    for (const cp of card.phases) {
      const ex = phaseByIdx.get(cp.idx);
      if (!ex) {
        const r = await client.query(
          `insert into phases (project_id, idx, name, done_at)
           values ($1,$2,$3, ${cp.done ? "now()" : "null"}) returning id`,
          [projectId, cp.idx, cp.name],
        );
        phaseIdByIdx.set(cp.idx, r.rows[0].id);
        st.details.push(`phase ${cp.idx} added: ${cp.name}`);
      } else {
        phaseIdByIdx.set(cp.idx, ex.id);
        if (ex.name !== cp.name || !!ex.done_at !== cp.done) {
          await client.query(
            `update phases set name=$2, done_at = ${
              cp.done ? "coalesce(done_at, now())" : "null"
            } where id=$1`,
            [ex.id, cp.name],
          );
          st.details.push(`phase ${cp.idx} updated: ${cp.name}${cp.done ? " (done)" : ""}`);
        }
      }
    }
    const cardIdx = new Set(card.phases.map((p) => p.idx));
    for (const ex of dbPhases) {
      if (cardIdx.has(ex.idx)) continue;
      const n = await client.query(
        "select count(*)::int as n from tasks where phase_id = $1",
        [ex.id],
      );
      if (n.rows[0].n === 0) {
        await client.query("delete from phases where id = $1", [ex.id]);
        st.details.push(`phase ${ex.idx} deleted (not in card): ${ex.name}`);
      } else {
        st.warnings.push(
          `phase ${ex.idx} '${ex.name}' is not in the card but has ${n.rows[0].n} task(s); kept`,
        );
      }
    }

    // ---- tasks (vault -> DB) ----
    const refs = card.tasks.map((t) => t.id!);
    const existing = (
      await client.query(
        `select ${TASK_COLS} from tasks where project_id = $1 or vault_ref = any($2)`,
        [projectId, refs],
      )
    ).rows as DbTask[];
    const byRef = new Map(
      existing.filter((t) => t.vault_ref).map((t) => [t.vault_ref!, t]),
    );
    const dbIdByRef = new Map<string, string>();
    for (const [i, t] of card.tasks.entries()) {
      const ref = t.id!;
      let phaseId: string | null = null;
      if (t.phase != null) {
        phaseId = phaseIdByIdx.get(t.phase) ?? null;
        if (!phaseId) st.warnings.push(`task ${ref}: phase ${t.phase} does not exist`);
      }
      const parentId = t.parent != null ? dbIdByRef.get(card.tasks[t.parent].id!) ?? null : null;
      const ex = byRef.get(ref);
      if (!ex) {
        const r = await client.query(
          `insert into tasks (project_id, phase_id, parent_id, title, core, today, due, est_min, done_at, sort, vault_ref)
           values ($1,$2,$3,$4,$5,$6,$7,$8, ${t.done ? "now()" : "null"}, $9, $10) returning id`,
          [projectId, phaseId, parentId, t.title, t.core, t.today, t.due, t.estMin, i, ref],
        );
        dbIdByRef.set(ref, r.rows[0].id);
        byRef.set(ref, {
          id: r.rows[0].id,
          parent_id: parentId,
          project_id: projectId,
          phase_id: phaseId,
          title: t.title,
          core: t.core,
          today: t.today,
          due: t.due,
          est_min: t.estMin,
          done_at: t.done ? new Date() : null,
          vault_ref: ref,
          sort: i,
        });
        st.tasksNew++;
        st.details.push(`task + ${ref} ${t.title}`);
      } else {
        dbIdByRef.set(ref, ex.id);
        if (
          ex.title !== t.title ||
          (ex.core ?? null) !== t.core ||
          (ex.today ?? null) !== t.today ||
          (ex.due ?? null) !== t.due ||
          (ex.est_min ?? null) !== t.estMin ||
          (ex.phase_id ?? null) !== phaseId ||
          (ex.parent_id ?? null) !== parentId ||
          ex.project_id !== projectId
        ) {
          await client.query(
            `update tasks set project_id=$2, phase_id=$3, parent_id=$4, title=$5, core=$6,
               today=$7, due=$8, est_min=$9, updated_at=now() where id=$1`,
            [ex.id, projectId, phaseId, parentId, t.title, t.core, t.today, t.due, t.estMin],
          );
          st.tasksUpd++;
          st.details.push(`task ~ ${ref} ${t.title}`);
        }
      }
    }

    // ---- pull back: done state ----
    const all = (
      await client.query(
        `select ${TASK_COLS}, created_at from tasks where project_id = $1 order by sort, created_at`,
        [projectId],
      )
    ).rows as (DbTask & { created_at: Date })[];
    const allByRef = new Map(all.filter((t) => t.vault_ref).map((t) => [t.vault_ref!, t]));

    const checkEdits = new Map<number, boolean>();
    for (const t of card.tasks) {
      const dbt = allByRef.get(t.id!);
      if (!dbt) continue;
      const done = !!dbt.done_at;
      if (done !== t.done) {
        checkEdits.set(t.line, done);
        st.details.push(`checkbox ${t.id} -> ${done ? "x" : "empty"}`);
      }
    }
    text = setCheckboxes(text, checkEdits);

    // orphan warnings
    const cardRefs = new Set(refs);
    for (const t of all) {
      if (t.vault_ref && !cardRefs.has(t.vault_ref)) {
        st.warnings.push(`task ${t.vault_ref} '${t.title}' is in the DB but not in the card; kept`);
      }
    }

    // ---- pull back: app-created tasks ----
    const idxByPhaseId = new Map(
      [...phaseIdByIdx].map(([idx, id]) => [id, idx]),
    );
    const specFor = (t: DbTask, id: string, indent: string) =>
      serialiseTaskLine({
        indent,
        done: !!t.done_at,
        title: t.title,
        phase: t.phase_id ? idxByPhaseId.get(t.phase_id) ?? null : null,
        due: t.due,
        estMin: t.est_min,
        core: t.core,
        today: t.today,
        id,
      });
    const assign = async (t: DbTask): Promise<string> => {
      const id = newTaskId(usedRefs);
      await client.query("update tasks set vault_ref = $1 where id = $2", [id, t.id]);
      st.details.push(`write-back task ${id} ${t.title}`);
      return id;
    };

    const unref = all.filter((t) => !t.vault_ref);
    const unrefIds = new Set(unref.map((t) => t.id));
    // new subtasks under a parent that is already in the card
    for (const c of unref) {
      if (!c.parent_id || unrefIds.has(c.parent_id)) continue;
      const parent = all.find((t) => t.id === c.parent_id);
      if (!parent?.vault_ref || !cardRefs.has(parent.vault_ref)) continue;
      const id = await assign(c);
      text = insertAfterTaskBlock(text, parent.vault_ref, [specFor(c, id, "\t")]);
    }
    // new top-level tasks, with their new subtasks
    const appended: string[] = [];
    for (const p of unref.filter((t) => !t.parent_id)) {
      const pid = await assign(p);
      appended.push(specFor(p, pid, ""));
      for (const c of unref.filter((t) => t.parent_id === p.id)) {
        appended.push(specFor(c, await assign(c), "\t"));
      }
    }
    text = insertLinesAtSectionEnd(text, "Tasks", appended);

    // ---- notes ----
    const dbNotes = (
      await client.query(
        "select id, body, created_at, vault_synced from notes where project_id = $1",
        [projectId],
      )
    ).rows as { id: string; body: string; created_at: Date; vault_synced: boolean }[];
    const keyOf = (date: string, body: string) => `${date}|${normaliseBody(body)}`;
    const dbKeys = new Set(
      dbNotes.map((n) => keyOf(formatIst(n.created_at).date, n.body)),
    );
    const vaultKeys = new Set(card.notes.map((n) => keyOf(n.date, n.body)));
    for (const n of card.notes) {
      const k = keyOf(n.date, n.body);
      if (dbKeys.has(k)) continue;
      await client.query(
        "insert into notes (project_id, body, created_at, vault_synced) values ($1,$2,$3,true)",
        [projectId, n.body, istToDate(n.date, n.time)],
      );
      dbKeys.add(k);
      st.notes++;
      st.details.push(`note + (to DB) ${n.date}: ${n.body}`);
    }
    const unsynced = dbNotes
      .filter((n) => !n.vault_synced)
      .sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
    const noteLines: string[] = [];
    for (const n of unsynced) {
      const ist = formatIst(n.created_at);
      if (!vaultKeys.has(keyOf(ist.date, n.body))) {
        noteLines.push(serialiseNoteLine(ist.date, ist.time, n.body));
        st.notes++;
        st.details.push(`note + (to card) ${ist.date} ${ist.time}: ${normaliseBody(n.body)}`);
      }
    }
    if (unsynced.length) {
      await client.query("update notes set vault_synced = true where id = any($1)", [
        unsynced.map((n) => n.id),
      ]);
    }
    text = insertLinesAtSectionTop(text, "Running notes", noteLines);

    // ---- file ----
    st.fileUpdated = text !== original;
    if (st.fileUpdated && !dryRun) fs.writeFileSync(file, bom + text, "utf8");

    await client.query(dryRun ? "rollback" : "commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  }
  return st;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const files = DIRS.flatMap((dir) =>
    fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
      .sort()
      .map((f) => path.join(dir, f)),
  ).filter(isProjectCard);
  if (files.length === 0) {
    console.log(`no cards in ${DIR}`);
    return;
  }

  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  let failed = 0;
  const total = { phases: 0, n: 0, u: 0, notes: 0, files: 0, projects: 0 };
  try {
    if (dryRun) console.log("dry run: DB changes are rolled back, no files are written");
    const usedRefs = new Set<string>(
      (
        await client.query("select vault_ref from tasks where vault_ref is not null")
      ).rows.map((r) => r.vault_ref as string),
    );
    for (const file of files) {
      try {
        const st = await syncFile(client, file, dryRun, usedRefs);
        console.log(
          `${st.slug.padEnd(18)} phases ${st.phases}  tasks +${st.tasksNew} ~${st.tasksUpd}  notes +${st.notes}  file ${
            st.fileUpdated ? (dryRun ? "would update" : "updated") : "unchanged"
          }`,
        );
        if (dryRun) for (const d of st.details) console.log(`    ${d}`);
        for (const w of st.warnings) console.log(`    warning: ${w}`);
        total.projects++;
        total.phases += st.phases;
        total.n += st.tasksNew;
        total.u += st.tasksUpd;
        total.notes += st.notes;
        if (st.fileUpdated) total.files++;
      } catch (e) {
        failed++;
        console.log(`${path.basename(file)}  FAILED: ${e instanceof Error ? e.message : e}`);
      }
    }
    console.log(
      `total  projects ${total.projects}  phases ${total.phases}  tasks +${total.n} ~${total.u}  notes +${total.notes}  files ${dryRun ? "to update" : "updated"} ${total.files}`,
    );
  } finally {
    client.release();
    await pool.end();
  }
  if (failed) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
