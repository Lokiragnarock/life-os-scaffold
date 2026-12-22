import type { History } from "./types";
import { merge, strip } from "./store";
import type { Saved, Store } from "./store";
import { newer, union } from "./sync";

export const CACHE_KEY = "the-system/history/v2";
export const LEGACY_KEY = "the-system/history/v1";
export const IMPORTED_KEY = "the-system/history/v1-imported";
export const TOKEN_KEY = "the-system/sync-token";

type Box = { data: Saved; updatedAt: number };
type Mem = Pick<Storage, "getItem" | "setItem">;
export interface RemoteOpts {
  fetch?: typeof fetch;
  storage?: Mem | null;
  /** Current page URL, and how to replace it (to drop the token). Default: location and history. */
  href?: () => string | null;
  replaceUrl?: (url: string) => void;
  /** Called when the server changed the cache. Default: a window "storage" event so pages re-render. */
  notify?: () => void;
  now?: () => number;
  base?: string;
}

export interface RemoteStore extends Store { start(): Promise<void> }

/** localStorage as the offline cache, synced last-write-wins with /api/history when a token is set. */
export function remoteStore(seed: History, opts: RemoteOpts = {}): RemoteStore {
  const storage = opts.storage !== undefined ? opts.storage : safeStorage();
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const now = opts.now ?? Date.now;
  const base = opts.base ?? "/api/history";
  const notify = opts.notify ?? (() => { if (typeof dispatchEvent === "function") dispatchEvent(new StorageEvent("storage", { key: CACHE_KEY })); });
  const get = (k: string) => { try { return storage?.getItem(k) ?? null; } catch { return null; } };
  const set = (k: string, v: string) => { try { storage?.setItem(k, v); } catch { /* private mode or full: keep going in memory */ } };

  let mem: Box | null = null;
  const empty = (): Box => ({ data: strip(seed), updatedAt: 0 });
  function read(): Box {
    if (mem) return mem;
    try {
      const b = JSON.parse(get(CACHE_KEY) ?? "null") as Box | null;
      // Before the first sync the old localStorage save is still the player's data; updatedAt 0 lets the server win.
      const legacy = b ? null : JSON.parse(get(LEGACY_KEY) ?? "null") as Partial<Saved> | null;
      mem = b && b.data && typeof b.updatedAt === "number" ? { data: strip(merge(seed, b.data)), updatedAt: b.updatedAt }
        : legacy ? { data: strip(merge(seed, legacy)), updatedAt: 0 } : empty();
    } catch { mem = empty(); }
    return mem;
  }
  function write(b: Box) { mem = b; set(CACHE_KEY, JSON.stringify(b)); }

  const token = () => get(TOKEN_KEY);
  function takeUrlToken() {
    const href = opts.href ? opts.href() : typeof location === "undefined" ? null : location.href;
    if (!href) return;
    const u = new URL(href, "http://x");
    const hash = new URLSearchParams(u.hash.slice(1));
    const t = u.searchParams.get("sync") ?? hash.get("sync");
    if (!t) return;
    set(TOKEN_KEY, t);
    u.searchParams.delete("sync");
    hash.delete("sync");
    u.hash = hash.toString();
    const out = u.pathname + u.search + u.hash;
    try { (opts.replaceUrl ?? ((x: string) => history.replaceState(null, "", x)))(out); } catch { /* no history API */ }
  }

  async function call(method: "GET" | "PUT", body?: Box): Promise<{ status: number; box: { data: Saved | null; updatedAt: number } | null } | null> {
    try {
      const res = await doFetch(base, {
        method,
        headers: { authorization: `Bearer ${token()}`, ...(body ? { "content-type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (res.status !== 200 && res.status !== 409) return { status: res.status, box: null };
      return { status: res.status, box: await res.json() };
    } catch { return null; }
  }

  /** Takes the server's row into the cache when it differs. */
  function adopt(box: { data: Saved | null; updatedAt: number } | null): boolean {
    if (!box?.data) return false;
    const cur = read();
    if (cur.updatedAt === box.updatedAt && JSON.stringify(cur.data) === JSON.stringify(box.data)) return false;
    write({ data: box.data, updatedAt: box.updatedAt });
    notify();
    return true;
  }

  let pushing = false, again = false;
  /** One PUT in flight; saves made meanwhile collapse into a single follow-up carrying the latest cache. */
  async function push(): Promise<boolean> {
    if (pushing) { again = true; return false; }
    pushing = true;
    let ok = false;
    try {
      do {
        again = false;
        const sent = read();
        const r = await call("PUT", sent);
        if (!r) break;
        ok = r.status === 200;
        if (read().updatedAt === sent.updatedAt) adopt(r.box);
        else again = true;
      } while (again);
    } finally { pushing = false; }
    return ok;
  }

  let syncing = false;
  async function sync() {
    if (!token() || syncing) return;
    syncing = true;
    try {
      const r = await call("GET");
      if (!r || !r.box) return;
      const remote = r.box.data ? r.box : null;
      if (remote && newer(read(), remote) === "remote") adopt(remote);
      const legacy = get(IMPORTED_KEY) ? null : get(LEGACY_KEY);
      let pending = false;
      if (legacy) {
        try { write({ data: union(read().data, JSON.parse(legacy) ?? {}), updatedAt: now() }); notify(); pending = true; } catch { /* corrupt legacy save: skip it */ }
      }
      if (pending || (read().updatedAt > 0 && newer(read(), remote) === "local")) {
        const ok = await push();
        if (ok && pending) set(IMPORTED_KEY, "1");
      }
    } finally { syncing = false; }
  }

  return {
    load: () => merge(seed, read().data),
    save(h) {
      write({ data: JSON.parse(JSON.stringify(strip(h))), updatedAt: now() });
      if (token()) void push();
    },
    async start() {
      takeUrlToken();
      if (!token()) return;
      if (typeof addEventListener === "function" && typeof document !== "undefined") {
        addEventListener("online", () => void sync());
        document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void sync(); });
      }
      await sync();
    },
  };
}

function safeStorage(): Storage | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}
