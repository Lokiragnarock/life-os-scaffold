import { DEMO as SEED } from "../data/demo";
import { strip } from "./store";
import type { Saved } from "./store";
import { CACHE_KEY, IMPORTED_KEY, LEGACY_KEY, TOKEN_KEY, remoteStore } from "./remote";

type Call = { method: string; body?: { data: Saved; updatedAt: number } };
type Reply = { status: number; body: unknown };

function mem(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}
function fakeFetch(replies: Reply[]) {
  const calls: Call[] = [];
  const f = (async (_u: string, init: RequestInit) => {
    calls.push({ method: init.method!, body: init.body ? JSON.parse(init.body as string) : undefined });
    const r = replies.shift() ?? { status: 200, body: { data: null, updatedAt: 0 } };
    return { status: r.status, json: async () => r.body };
  }) as unknown as typeof fetch;
  return { f, calls };
}
const sleepOn = (d: string): Saved => ({ ...strip(SEED), sleep: [{ date: d, hours: 7 }] });
const cached = (data: Saved, updatedAt: number) => JSON.stringify({ data, updatedAt });
const make = (storage: ReturnType<typeof mem>, f: typeof fetch, now = 1000, notify = () => {}) =>
  remoteStore(SEED, { storage, fetch: f, now: () => now, notify, href: () => null });

describe("remoteStore", () => {
  it("does nothing on the network without a token", async () => {
    const st = mem(), { f, calls } = fakeFetch([]);
    const s = make(st, f);
    await s.start();
    s.save({ ...SEED, sleep: [...SEED.sleep, { date: "2026-10-01", hours: 6 }] });
    expect(calls).toHaveLength(0);
    expect(s.load().sleep.some(x => x.date === "2026-10-01")).toBe(true);
  });
  it("takes the token from the URL and removes it", async () => {
    const st = mem(), { f } = fakeFetch([]);
    let replaced = "";
    await remoteStore(SEED, { storage: st, fetch: f, href: () => "https://x.app/web/?sync=abc&date=2026-10-01", replaceUrl: u => { replaced = u; } }).start();
    expect(st.m.get(TOKEN_KEY)).toBe("abc");
    expect(replaced).toBe("/web/?date=2026-10-01");
  });
  it("PUTs when local is newer", async () => {
    const st = mem({ [TOKEN_KEY]: "t", [CACHE_KEY]: cached(sleepOn("2026-10-01"), 500) });
    const { f, calls } = fakeFetch([{ status: 200, body: { data: null, updatedAt: 0 } }, { status: 200, body: { data: sleepOn("2026-10-01"), updatedAt: 500 } }]);
    await make(st, f).start();
    expect(calls.map(c => c.method)).toEqual(["GET", "PUT"]);
    expect(calls[1].body!.updatedAt).toBe(500);
  });
  it("adopts remote when newer and notifies", async () => {
    const st = mem({ [TOKEN_KEY]: "t", [CACHE_KEY]: cached(sleepOn("2026-10-01"), 500) });
    const { f, calls } = fakeFetch([{ status: 200, body: { data: sleepOn("2026-10-09"), updatedAt: 900 } }]);
    let n = 0;
    const s = make(st, f, 1000, () => n++);
    await s.start();
    expect(calls.map(c => c.method)).toEqual(["GET"]);
    expect(JSON.parse(st.m.get(CACHE_KEY)!).updatedAt).toBe(900);
    expect(s.load().sleep.some(x => x.date === "2026-10-09")).toBe(true);
    expect(n).toBe(1);
  });
  it("does nothing when in sync", async () => {
    const d = sleepOn("2026-10-01");
    const st = mem({ [TOKEN_KEY]: "t", [CACHE_KEY]: cached(d, 500) });
    const { f, calls } = fakeFetch([{ status: 200, body: { data: d, updatedAt: 500 } }]);
    await make(st, f).start();
    expect(calls).toHaveLength(1);
  });
  it("adopts the server row on 409", async () => {
    const st = mem({ [TOKEN_KEY]: "t", [CACHE_KEY]: cached(sleepOn("2026-10-01"), 500) });
    const { f } = fakeFetch([
      { status: 200, body: { data: null, updatedAt: 0 } },
      { status: 409, body: { data: sleepOn("2026-10-07"), updatedAt: 700 } },
    ]);
    const s = make(st, f);
    await s.start();
    expect(JSON.parse(st.m.get(CACHE_KEY)!).updatedAt).toBe(700);
    expect(s.load().sleep.some(x => x.date === "2026-10-07")).toBe(true);
  });
  it("writes the returned craft overlay into the cache", async () => {
    const d = sleepOn("2026-10-01");
    const over: Saved = { ...d, milestones: [{ date: "2026-10-02", id: "whitepaper.outline" }] };
    const st = mem({ [TOKEN_KEY]: "t", [CACHE_KEY]: cached(d, 500) });
    const { f } = fakeFetch([{ status: 200, body: { data: null, updatedAt: 0 } }, { status: 200, body: { data: over, updatedAt: 500 } }]);
    const s = make(st, f);
    await s.start();
    expect(s.load().milestones.some(m => m.id === "whitepaper.outline")).toBe(true);
  });
  it("shows the legacy v1 save before any sync, even without a token", () => {
    const legacy = JSON.stringify({ sleep: [{ date: "2026-09-30", hours: 8 }], ranks: {} });
    const s = make(mem({ [LEGACY_KEY]: legacy }), fakeFetch([]).f);
    expect(s.load().sleep.some(x => x.date === "2026-09-30" && x.hours === 8)).toBe(true);
  });
  it("imports the legacy v1 save once, flagging only after a successful PUT", async () => {
    const legacy = JSON.stringify({ sleep: [{ date: "2026-09-30", hours: 8 }], ranks: { speed: { rank: "E", date: "2026-10-01" } } });
    const st = mem({ [TOKEN_KEY]: "t", [LEGACY_KEY]: legacy });
    const failing = fakeFetch([{ status: 200, body: { data: null, updatedAt: 0 } }, { status: 500, body: {} }]);
    await make(st, failing.f).start();
    expect(st.m.has(IMPORTED_KEY)).toBe(false);
    expect(failing.calls[1].body!.data.sleep).toHaveLength(1);

    const sent = failing.calls[1].body!.data;
    const ok = fakeFetch([{ status: 200, body: { data: null, updatedAt: 0 } }, { status: 200, body: { data: sent, updatedAt: 1000 } }]);
    await make(st, ok.f).start();
    expect(st.m.get(IMPORTED_KEY)).toBe("1");
    expect(ok.calls.map(c => c.method)).toEqual(["GET", "PUT"]);

    const after = fakeFetch([{ status: 200, body: { data: sent, updatedAt: 1000 } }]);
    await make(st, after.f).start();
    expect(after.calls.map(c => c.method)).toEqual(["GET"]);
  });
});
