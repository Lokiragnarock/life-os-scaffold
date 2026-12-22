import type { Rank, TreeId } from "./types";
import { RANKS } from "./types";
import { KEYS } from "./store";
import type { Saved } from "./store";

/** Last write wins on updatedAt (ms). */
export function newer(local: { updatedAt: number }, remote: { updatedAt: number } | null): "local" | "remote" | "same" {
  if (!remote || local.updatedAt > remote.updatedAt) return "local";
  return local.updatedAt < remote.updatedAt ? "remote" : "same";
}

const sorted = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(sorted)
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => [k, sorted(x)]))
    : v;
const ident = (k: string, r: unknown) => k === "activities" ? (r as { id: string }).id : JSON.stringify(sorted(r));
const rankIdx = (r: Rank) => RANKS.indexOf(r);

/** Merges a legacy save into current data: records deduped by identity, higher rank per tree kept. */
export function union(a: Saved, b: Partial<Saved>): Saved {
  const out = { ...a, ranks: { ...a.ranks } } as Saved;
  for (const k of KEYS) {
    const seen = new Set<string>(), rows: unknown[] = [];
    for (const r of [...(a[k] as unknown[]), ...((b[k] as unknown[]) ?? [])]) {
      const id = ident(k, r);
      if (!seen.has(id)) { seen.add(id); rows.push(r); }
    }
    (out[k] as unknown[]) = rows;
  }
  for (const [t, r] of Object.entries(b.ranks ?? {})) {
    const cur = out.ranks[t as TreeId];
    if (!cur || rankIdx(r.rank) > rankIdx(cur.rank) || (r.rank === cur.rank && r.date < cur.date)) out.ranks[t as TreeId] = r;
  }
  return out;
}
