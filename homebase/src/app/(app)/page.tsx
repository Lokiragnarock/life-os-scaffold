import { Suspense } from "react";
import { connection } from "next/server";
import { getEvents } from "@/lib/calendar";
import {
  getDoneToday,
  getProjects,
  getSprintTasks,
  getTaskTree,
  getTasksDueBetween,
} from "@/lib/data";
import { enabled } from "@/lib/env";
import { addDays, nowMs, todayIST, weekStart } from "@/lib/dates";
import { computeQuestWindows } from "@/lib/quest-windows";
import { HomeView } from "@/components/home/HomeView";
import { toProjectView, toTaskView } from "@/components/home/map";
import { eventsOnDay, shiftMonth } from "@/components/home/time";
import type { HomeData } from "@/components/home/types";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function validDay(v: string | string[] | undefined): string | null {
  if (typeof v !== "string" || !DAY.test(v)) return null;
  try {
    return addDays(v, 0) === v ? v : null;
  } catch {
    return null;
  }
}

function validMonth(v: string | string[] | undefined): string | null {
  return typeof v === "string" && MONTH.test(v) ? v : null;
}

async function HomeLoader({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const today = todayIST();
  const now = nowMs();

  const weekParam = validDay(sp.week);
  const monthParam = validMonth(sp.month);
  const month = monthParam ?? today.slice(0, 7);

  const ws = weekStart(weekParam ?? today);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const we = weekDays[6];

  const first = `${month}-01`;
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const gridStart = weekStart(first);
  const gridEnd = addDays(weekStart(last), 6);
  const gridDays = Array.from(
    { length: (Date.parse(gridEnd) - Date.parse(gridStart)) / 86_400_000 + 1 },
    (_, i) => addDays(gridStart, i),
  );

  const from = ws < gridStart ? ws : gridStart;
  const to = we > gridEnd ? we : gridEnd;

  const slEnabled = enabled(process.env.NEXT_PUBLIC_SL_URL);
  const sprintOn = process.env.NEXT_PUBLIC_HOMEBASE_SPRINT === "1";
  const sprintFrom = weekStart(today);

  const [tasks, doneToday, projects, events, due, sprint] = await Promise.all([
    getTaskTree(),
    getDoneToday(),
    getProjects(),
    getEvents(from, to),
    getTasksDueBetween(from, to),
    sprintOn ? getSprintTasks(sprintFrom, addDays(sprintFrom, 6)) : Promise.resolve(null),
  ]);

  const open = due.filter((t) => !t.doneAt && t.due);
  const data: HomeData = {
    today,
    weekDays,
    weekParam,
    month,
    gridDays,
    eventDays: gridDays.filter((d) => eventsOnDay(events, d).length > 0),
    overdueDays: [...new Set(open.filter((t) => t.due! < today && gridDays.includes(t.due!)).map((t) => t.due!))],
    calendarConfigured: enabled(process.env.GCAL_ICS_URL),
    weekEvents: weekDays.flatMap((d) => eventsOnDay(events, d)).filter((e, i, all) => all.indexOf(e) === i),
    weekChips: open
      .filter((t) => t.due! >= ws && t.due! <= we)
      .map((t) => ({ id: t.id, title: t.title, due: t.due! })),
    slEnabled,
    quests: slEnabled
      ? Object.fromEntries(
          weekDays.map((d) => [d, computeQuestWindows(eventsOnDay(events, d), d, now)]),
        )
      : {},
    sprint,
    tasks: tasks.map(toTaskView),
    doneToday: doneToday.map(toTaskView),
    projects: projects.map(toProjectView),
  };

  return <HomeView data={data} />;
}

export default function Home(props: PageProps<"/">) {
  return (
    <Suspense fallback={<div className="h-[160px]" />}>
      <HomeLoader searchParams={props.searchParams} />
    </Suspense>
  );
}
