import { addDays } from "./dates";
import type { CalEvent } from "@/lib/quest-windows";

export type Recurring = { dow: number; hour: number; minute: number; minutes: number; title: string };

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const ENTRY = /^(\w{3})\s+(\d{1,2}):(\d{2})\s+(\d+)\s+(.+)$/;
const MAX_DAYS = 120;

/** Parses "Thu 20:00 30 Title; Mon 09:00 45 Other"; invalid entries are skipped. */
export function parseRecurring(raw: string | undefined): Recurring[] {
  if (!raw) return [];
  const out: Recurring[] = [];
  for (const part of raw.split(";")) {
    const m = ENTRY.exec(part.trim());
    if (!m) continue;
    const dow = DAYS.indexOf(m[1].toLowerCase());
    const hour = Number(m[2]);
    const minute = Number(m[3]);
    const minutes = Number(m[4]);
    const title = m[5].trim();
    if (dow < 0 || hour > 23 || minute > 59 || minutes < 1 || minutes > 1440 || !title) continue;
    out.push({ dow, hour, minute, minutes, title });
  }
  return out;
}

/** Expands entries into events for the IST dates from..to inclusive. */
export function expandRecurring(entries: Recurring[], from: string, to: string): CalEvent[] {
  if (entries.length === 0) return [];
  const out: CalEvent[] = [];
  const p = (n: number) => String(n).padStart(2, "0");
  for (let i = 0, day = from; day <= to && i < MAX_DAYS; i++, day = addDays(from, i)) {
    const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
    for (const e of entries) {
      if (e.dow !== dow) continue;
      const start = new Date(`${day}T${p(e.hour)}:${p(e.minute)}:00+05:30`);
      out.push({
        id: `recurring-${day}-${p(e.hour)}${p(e.minute)}-${e.title}`,
        title: e.title,
        start: start.toISOString(),
        end: new Date(start.getTime() + e.minutes * 60_000).toISOString(),
        allDay: false,
      });
    }
  }
  return out;
}
