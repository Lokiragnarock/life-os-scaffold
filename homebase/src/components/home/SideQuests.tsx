import Link from "next/link";
import type { ProjectView } from "./types";

export function SideQuests({ projects }: { projects: ProjectView[] }) {
  if (projects.length === 0) return null;

  return (
    <section aria-label="Side quests" className="mt-16">
      <h2 className="mb-4 text-[22px] leading-7 font-medium">Side quests</h2>
      <ul className="grid grid-cols-4 gap-4">
        {projects.map((p) => {
          const current = p.currentIdx >= 0 ? p.phases[p.currentIdx] : null;
          return (
            <li key={p.id}>
              <Link
                href={`/p/${p.slug}`}
                className="card flex h-full flex-col border border-line bg-surface p-4"
              >
                <span className="text-[20px] leading-6 font-semibold">{p.name}</span>
                {p.phases.length > 0 && (
                  <>
                    <span aria-hidden className="mt-3 flex gap-0.5">
                      {p.phases.map((ph) => (
                        <span
                          key={ph.id}
                          className={`h-[6px] flex-1 ${ph.done ? "bg-ink" : "bg-line"}`}
                        />
                      ))}
                    </span>
                    <span className="mt-2 font-mono text-[12px] leading-4 text-muted">
                      {current
                        ? `Phase ${p.currentIdx + 1}/${p.phases.length} · ${current.name}`
                        : `${p.phases.length}/${p.phases.length} phases done`}
                    </span>
                  </>
                )}
                {p.nextTitle && (
                  <span className="mt-3 line-clamp-2 text-[14px] leading-5 text-muted">
                    {p.nextTitle}
                  </span>
                )}
                <span className="mt-auto self-end pt-4 font-mono text-[12px] leading-4 text-muted">
                  {p.openCount} open
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
