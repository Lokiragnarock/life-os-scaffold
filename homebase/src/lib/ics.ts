import ical, { type VEvent } from "node-ical";
import type { CalEvent } from "@/lib/quest-windows";

function text(v: unknown): string {
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && "val" in v) return String((v as { val: unknown }).val);
  return "";
}

export function expandEvents(body: string, from: string, to: string): CalEvent[] {
  const rangeStart = new Date(`${from}T00:00:00+05:30`);
  const rangeEnd = new Date(`${to}T23:59:59.999+05:30`);
  const out: CalEvent[] = [];

  for (const item of Object.values(ical.parseICS(body))) {
    if (!item || item.type !== "VEVENT") continue;
    const ev = item as VEvent;
    if (ev.status === "CANCELLED" || !ev.start) continue;
    const instances = ical.expandRecurringEvent(ev, {
      from: rangeStart,
      to: rangeEnd,
      expandOngoing: true,
    });
    for (const inst of instances) {
      const allDay = !!inst.isFullDay;
      const start = allDay
        ? new Date(`${localDate(inst.start)}T00:00:00+05:30`)
        : new Date(inst.start);
      const end = allDay
        ? new Date(`${localDate(inst.end)}T00:00:00+05:30`)
        : new Date(inst.end);
      if (end <= rangeStart || start > rangeEnd) continue;
      out.push({
        id: `${ev.uid}@${start.toISOString()}`,
        title: text(inst.summary) || "Busy",
        start: start.toISOString(),
        end: end.toISOString(),
        allDay,
      });
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}

function localDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
