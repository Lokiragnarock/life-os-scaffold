import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { timingSafeEqual } from "node:crypto";
// Type-only imports: the function must not load app modules at runtime (ESM on Vercel needs file extensions).
import type { Milestone } from "../src/system/types";
import type { Saved } from "../src/system/store";

const KEYS = ["activities", "sleep", "gym", "draws", "strength", "focus", "mocks", "milestones", "rest"] as const;

/** Homebase phases mapped to a side quest step: `${quest}.${step}` and when it was done. */
export type Phase = { id: string; doneAt: Date | null };

/** Calendar date in India, whatever the machine's zone. */
export function istDate(ts: Date): string {
  return new Date(ts.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

/** Replaces the craft milestones in data with the done phases. Phases own these. */
export function overlayCraft(data: Saved, phases: Phase[]): Saved {
  const known = new Set(phases.map(p => p.id));
  const own = data.milestones.filter(m => !known.has(m.id));
  const craft = phases.filter(p => p.doneAt).map(p => ({ date: istDate(p.doneAt!), id: p.id }));
  return { ...data, milestones: [...own, ...craft] };
}

/** Craft milestones logged in Solo Leveling whose phase is not done yet. */
export function craftToComplete(data: Saved, phases: Phase[]): Milestone[] {
  const open = new Set(phases.filter(p => !p.doneAt).map(p => p.id));
  return data.milestones.filter(m => open.has(m.id) && /^\d{4}-\d{2}-\d{2}$/.test(m.date));
}

export function withoutCraft(data: Saved, phases: Phase[]): Saved {
  const known = new Set(phases.map(p => p.id));
  return { ...data, milestones: data.milestones.filter(m => !known.has(m.id)) };
}

const MAX_BYTES = 1_000_000;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

function authorized(req: Request, token: string): boolean {
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${token}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Body must be { data: Saved, updatedAt } with every KEYS array and a ranks object. */
function valid(b: unknown): b is { data: Saved; updatedAt: number } {
  const x = b as { data?: Record<string, unknown>; updatedAt?: unknown } | null;
  if (!x || typeof x.updatedAt !== "number" || !Number.isFinite(x.updatedAt) || !x.data || typeof x.data !== "object") return false;
  const r = x.data.ranks;
  return !!r && typeof r === "object" && !Array.isArray(r) && KEYS.every(k => Array.isArray(x.data![k]));
}

type Sql = NeonQueryFunction<false, false>;

async function phases(sql: Sql): Promise<Phase[]> {
  const rows = await sql`select p.sl_quest_id || '.' || ph.sl_step_id as id, ph.done_at from phases ph join projects p on p.id = ph.project_id
    where p.sl_quest_id is not null and ph.sl_step_id is not null`;
  return rows.map(r => ({ id: r.id, doneAt: r.done_at ? new Date(r.done_at) : null }));
}

/** The stored row with craft milestones overlaid from the phases. */
async function current(sql: Sql): Promise<{ data: Saved | null; updatedAt: number }> {
  const [rows, ph] = await Promise.all([
    sql`select data, (extract(epoch from updated_at) * 1000)::bigint as ms from sl_history where id = 'default'`,
    phases(sql),
  ]);
  const base = rows[0]?.data;
  if (!base) return { data: null, updatedAt: 0 };
  return { data: overlayCraft(base, ph), updatedAt: Number(rows[0].ms) };
}

async function put(sql: Sql, body: { data: Saved; updatedAt: number }) {
  const ph = await phases(sql);
  for (const m of craftToComplete(body.data, ph)) {
    const [quest, step] = m.id.split(".");
    await sql`update phases set done_at = ${`${m.date}T12:00:00+05:30`}::timestamptz
      where done_at is null and sl_step_id = ${step} and project_id = (select id from projects where sl_quest_id = ${quest})`;
  }
  const stored = await sql`insert into sl_history (id, data, updated_at)
    values ('default', ${JSON.stringify(withoutCraft(body.data, ph))}::jsonb, to_timestamp(${body.updatedAt} / 1000.0))
    on conflict (id) do update set data = excluded.data, updated_at = excluded.updated_at
    where sl_history.updated_at < excluded.updated_at returning id`;
  return json(await current(sql), stored.length ? 200 : 409);
}

export default {
  async fetch(req: Request): Promise<Response> {
    const url = process.env.DATABASE_URL, token = process.env.SL_SYNC_TOKEN;
    if (!url || !token) return json({ error: "server is missing DATABASE_URL or SL_SYNC_TOKEN" }, 500);
    if (req.method !== "GET" && req.method !== "PUT") return json({ error: "method not allowed" }, 405);
    if (!authorized(req, token)) return json({ error: "unauthorized" }, 401);
    const sql = neon(url);
    try {
      if (req.method === "GET") return json(await current(sql));
      const text = await req.text();
      if (text.length > MAX_BYTES) return json({ error: "payload too large" }, 413);
      let body: unknown;
      try { body = JSON.parse(text); } catch { return json({ error: "invalid json" }, 400); }
      if (!valid(body)) return json({ error: "invalid body" }, 400);
      return await put(sql, body);
    } catch {
      return json({ error: "database error" }, 500);
    }
  },
};
