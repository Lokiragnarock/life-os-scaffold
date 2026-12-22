import type { SprintTask } from "@/lib/data";
import { weekdayShort } from "./time";

export function Sprint({ tasks }: { tasks: SprintTask[] }) {
  return (
    <section aria-label="Weekly sprint" className="mt-8">
      <h2 className="mb-4 text-[22px] leading-7 font-medium">This week&apos;s sprint</h2>
      {tasks.length === 0 ? (
        <p className="text-[14px] leading-5 text-muted">No tasks due this week. Plan it on Sunday.</p>
      ) : (
        <ul>
          {tasks.map((t) => (
            <li key={t.id} className="flex items-baseline gap-4 border-b border-line py-[9px]">
              <span className="min-w-0 flex-1 text-[16px] leading-6 break-words">{t.title}</span>
              {t.projectName ? (
                <span className="font-mono text-[12px] leading-4 text-muted">{t.projectName}</span>
              ) : null}
              <span className="w-10 text-right font-mono text-[12px] leading-4 text-muted">
                {weekdayShort(t.due)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
