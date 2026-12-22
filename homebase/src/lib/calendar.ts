import "server-only";
import { cacheLife } from "next/cache";
import { enabled } from "@/lib/env";
import { expandEvents } from "@/lib/ics";
import { expandRecurring, parseRecurring } from "@/lib/recurring";
import type { CalEvent } from "@/lib/quest-windows";

export type { CalEvent };

// Only a successful download is cached; a failure throws and is retried on the next request.
async function fetchIcs(url: string): Promise<string> {
  "use cache";
  cacheLife({ stale: 600, revalidate: 600, expire: 3600 });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`calendar fetch failed: ${res.status}`);
  return res.text();
}

export async function getEvents(from: string, to: string): Promise<CalEvent[]> {
  const fixed = expandRecurring(parseRecurring(process.env.HOMEBASE_RECURRING), from, to);
  const merged = (cal: CalEvent[]) =>
    [...cal, ...fixed].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
  const url = process.env.GCAL_ICS_URL;
  if (!url || !enabled(url)) return merged([]);
  try {
    return merged(expandEvents(await fetchIcs(url), from, to));
  } catch (err) {
    const cause = err instanceof Error && err.cause instanceof Error ? ` (${err.cause.message})` : "";
    console.error("[calendar]", err instanceof Error ? err.message + cause : err);
    return merged([]);
  }
}
