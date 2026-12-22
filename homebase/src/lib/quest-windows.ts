export type CalEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
};

export type QuestWindow = { start: string; end: string; minutes: number };

const MIN = 60_000;
const BUFFER = 30 * MIN;
const MIN_GAP = 45 * MIN;
const MAX_WINDOWS = 3;
const MAX_LEN = 120 * MIN;
const BREAK = 60 * MIN;
const STEP = 15 * MIN;

export function computeQuestWindows(
  events: Pick<CalEvent, "start" | "end" | "allDay">[],
  dayISO: string,
  now?: number,
): QuestWindow[] {
  const open = new Date(`${dayISO}T08:00:00+05:30`).getTime();
  const dayStart = now && now > open ? Math.ceil(now / STEP) * STEP : open;
  const dayEnd = new Date(`${dayISO}T22:00:00+05:30`).getTime();

  const busy = events
    .filter((e) => !e.allDay)
    .map((e) => [
      new Date(e.start).getTime() - BUFFER,
      new Date(e.end).getTime() + BUFFER,
    ])
    .filter(([s, e]) => e > dayStart && s < dayEnd)
    .sort((a, b) => a[0] - b[0]);

  const gaps: [number, number][] = [];
  let cursor = dayStart;
  for (const [s, e] of busy) {
    if (s > cursor) gaps.push([cursor, Math.min(s, dayEnd)]);
    cursor = Math.max(cursor, e);
    if (cursor >= dayEnd) break;
  }
  if (cursor < dayEnd) gaps.push([cursor, dayEnd]);

  // A long free stretch becomes focused blocks of at most 2 h with a 1 h break between them.
  const blocks: [number, number][] = [];
  for (const [s, e] of gaps) {
    for (let t = s; e - t >= MIN_GAP; t += MAX_LEN + BREAK) blocks.push([t, Math.min(t + MAX_LEN, e)]);
  }

  return blocks
    .sort((a, b) => b[1] - b[0] - (a[1] - a[0]))
    .slice(0, MAX_WINDOWS)
    .sort((a, b) => a[0] - b[0])
    .map(([s, e]) => ({
      start: new Date(s).toISOString(),
      end: new Date(e).toISOString(),
      minutes: Math.round((e - s) / MIN),
    }));
}
