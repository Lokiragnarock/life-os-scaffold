"use client";

import Link from "next/link";
import { isoWeek, weekStart } from "@/lib/dates";
import {
  clock,
  dayLong,
  dayMonthShort,
  dayNum,
  eventsOnDay,
  istMinutesOfDay,
  layoutLanes,
  minutesInDay,
  weekdayShort,
} from "./time";
import { useMinute } from "./useNow";
import type { HomeData } from "./types";

const FIRST_HOUR = 7;
const LAST_HOUR = 23;
const HOUR_H = 48;
const HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i);
const GRID_H = HOURS.length * HOUR_H;
const COLS = "grid grid-cols-[40px_repeat(7,minmax(0,1fr))]";

function span(startMin: number, endMin: number) {
  const s = Math.max(startMin, FIRST_HOUR * 60);
  const e = Math.min(endMin, (LAST_HOUR + 1) * 60);
  if (e <= s) return null;
  return {
    top: ((s - FIRST_HOUR * 60) / 60) * HOUR_H,
    height: Math.max(((e - s) / 60) * HOUR_H, 20),
  };
}

export function WeekGrid({ data }: { data: HomeData }) {
  const { today, weekDays, weekEvents, weekChips, quests, calendarConfigured } = data;
  const minute = useMinute();
  const nowMin = minute === null ? null : istMinutesOfDay(minute);
  const isCurrentWeek = weekDays[0] === weekStart(today);

  return (
    <section aria-label="Week" className="mt-16">
      <div className="mb-4 flex items-baseline gap-4">
        <h2 className="font-mono text-[11px] uppercase leading-4 tracking-[0.08em] text-muted">
          Week {isoWeek(weekDays[0])} · {dayMonthShort(weekDays[0])} to {dayMonthShort(weekDays[6])}
        </h2>
        {!isCurrentWeek && (
          <Link
            href="/"
            scroll={false}
            className="hover-ink press font-mono text-[11px] uppercase leading-4 tracking-[0.08em] text-muted"
          >
            this week
          </Link>
        )}
        {!calendarConfigured && (
          <p className="font-mono text-[11px] leading-4 text-muted">calendar not connected</p>
        )}
      </div>

      <div className={COLS} aria-hidden>
        <span />
        {weekDays.map((d) => (
          <div
            key={d}
            className={`px-2 py-1.5 font-mono text-[13px] leading-5 ${
              d === today ? "bg-ink text-white" : "text-muted"
            }`}
          >
            {weekdayShort(d)} {dayNum(d)}
          </div>
        ))}
      </div>

      <div className={COLS}>
        <span />
        {weekDays.map((d) => {
          const chips = weekChips.filter((c) => c.due === d);
          const allDay = eventsOnDay(weekEvents, d).filter((e) => e.allDay);
          return (
            <ul
              key={d}
              aria-label={`Due and all-day, ${dayLong(d)}`}
              className="min-h-[40px] border-l border-line px-1 py-1.5"
            >
              {allDay.map((e) => (
                <li
                  key={e.id}
                  title={e.title}
                  className="mb-1 truncate border border-ink px-1.5 py-[2px] text-[12px] leading-4"
                >
                  {e.title}
                </li>
              ))}
              {chips.map((c) => (
                <li
                  key={c.id}
                  title={c.title}
                  className="mb-1 truncate bg-ink px-1.5 py-[3px] text-[12px] leading-4 text-white"
                >
                  {c.title}
                </li>
              ))}
            </ul>
          );
        })}
      </div>

      <div className="relative border-b border-line" style={{ height: GRID_H }}>
        <div aria-hidden className="absolute inset-y-0 left-0 w-[40px]">
          {HOURS.map((h, i) => (
            <span
              key={h}
              className="absolute left-0 font-mono text-[11px] leading-4 text-muted"
              style={{ top: i * HOUR_H + 4 }}
            >
              {String(h).padStart(2, "0")}
            </span>
          ))}
        </div>
        <div aria-hidden className="absolute inset-y-0 right-0 left-[40px]">
          {HOURS.map((h, i) => (
            <span
              key={h}
              className="absolute inset-x-0 h-px bg-line"
              style={{ top: i * HOUR_H }}
            />
          ))}
        </div>
        <div className={`${COLS} relative h-full`}>
          <span />
          {weekDays.map((d) => (
            <DayColumn
              key={d}
              day={d}
              isToday={d === today}
              past={d < today}
              nowMin={nowMin}
              events={eventsOnDay(weekEvents, d).filter((e) => !e.allDay)}
              windows={quests[d] ?? []}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function DayColumn({
  day,
  isToday,
  past,
  nowMin,
  events,
  windows,
}: {
  day: string;
  isToday: boolean;
  past: boolean;
  nowMin: number | null;
  events: HomeData["weekEvents"];
  windows: HomeData["quests"][string];
}) {
  const blocks = events
    .map((e) => ({
      e,
      s: minutesInDay(e.start, day),
      en: minutesInDay(e.end, day),
    }))
    .map((b) => ({ ...b, pos: span(b.s, b.en) }))
    .filter((b) => b.pos);
  const lanes = layoutLanes(blocks.map((b) => ({ start: b.s, end: b.en })));
  const nowPos = isToday && nowMin !== null ? span(nowMin, nowMin + 1) : null;

  return (
    <div role="group" aria-label={dayLong(day)} className="relative h-full border-l border-line">
      {!past &&
        windows.map((w) => {
          const pos = span(minutesInDay(w.start, day), minutesInDay(w.end, day));
          if (!pos) return null;
          return (
            <div
              key={w.start}
              className="absolute inset-x-0 border border-dashed border-faint bg-[rgba(17,17,17,0.04)] px-1.5 py-1 font-mono text-[11px] leading-4 text-muted"
              style={{ top: pos.top, height: pos.height }}
              title={`${clock(w.start)} to ${clock(w.end)}`}
            >
              quest window
            </div>
          );
        })}
      {blocks.map((b, i) => (
        <div
          key={b.e.id}
          title={`${clock(b.e.start)} to ${clock(b.e.end)} · ${b.e.title}`}
          className="absolute overflow-hidden border border-ink px-1.5 py-[2px] text-[12px] leading-4"
          style={{
            top: b.pos!.top,
            height: b.pos!.height,
            left: `${(lanes[i].lane / lanes[i].lanes) * 100}%`,
            width: `calc(${100 / lanes[i].lanes}% - 2px)`,
          }}
        >
          {b.e.title}
        </div>
      ))}
      {nowPos && (
        <div
          aria-hidden
          className="absolute inset-x-0 h-px bg-neg"
          style={{ top: nowPos.top }}
        />
      )}
    </div>
  );
}
