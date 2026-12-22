import type { CalEvent } from "@/lib/quest-windows";

const IST_MS = 330 * 60_000;
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function parts(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return { y, m, d, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

export const dayNum = (day: string) => parts(day).d;
export const weekdayShort = (day: string) => WEEKDAYS[parts(day).dow];
export const dayLong = (day: string) => {
  const { m, d, dow } = parts(day);
  return `${WEEKDAYS_LONG[dow]} ${d} ${MONTHS_LONG[m - 1]}`;
};
export const dayMonthShort = (day: string) => {
  const { m, d } = parts(day);
  return `${d} ${MONTHS[m - 1]}`;
};
export const monthTitle = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS_LONG[m - 1]} ${y}`;
};

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function dayStartMs(day: string): number {
  return new Date(`${day}T00:00:00+05:30`).getTime();
}

export function minutesInDay(iso: string, day: string): number {
  return (Date.parse(iso) - dayStartMs(day)) / 60_000;
}

export function clock(iso: string): string {
  return new Date(Date.parse(iso) + IST_MS).toISOString().slice(11, 16);
}

export function istMinutesOfDay(ms: number): number {
  const d = new Date(ms + IST_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function duration(minutes: number): string {
  return minutes < 60 ? `${minutes}m` : `${+(minutes / 60).toFixed(1)}h`;
}

export function eventsOnDay(events: CalEvent[], day: string): CalEvent[] {
  const s = dayStartMs(day);
  const e = s + 86_400_000;
  return events.filter((ev) => Date.parse(ev.start) < e && Date.parse(ev.end) > s);
}

export function layoutLanes(items: { start: number; end: number }[]) {
  const order = items.map((_, i) => i).sort((a, b) => items[a].start - items[b].start);
  const out: { lane: number; lanes: number }[] = items.map(() => ({ lane: 0, lanes: 1 }));
  let cluster: number[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    for (const i of cluster) out[i].lanes = laneEnds.length;
    cluster = [];
    laneEnds = [];
  };

  for (const i of order) {
    if (items[i].start >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }
    let lane = laneEnds.findIndex((end) => end <= items[i].start);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = items[i].end;
    out[i].lane = lane;
    cluster.push(i);
    clusterEnd = Math.max(clusterEnd, items[i].end);
  }
  flush();
  return out;
}
