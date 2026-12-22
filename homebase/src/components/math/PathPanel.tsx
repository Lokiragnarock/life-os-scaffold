import type { MathLog } from "@/db/schema";
import type { MathPhaseState } from "@/lib/data";
import type { MathBook, MathPathConfig } from "@/lib/math";

const LABEL = "font-mono text-[11px] leading-4 tracking-[0.08em] text-muted uppercase";

function Books({ books }: { books: MathBook[] }) {
  return (
    <ul className="mt-1">
      {books.map((b) => (
        <li key={b.url} className="text-[15px] leading-[24px]">
          <a
            href={b.url}
            target="_blank"
            rel="noreferrer"
            className="m-hover text-ink underline decoration-faint underline-offset-4"
          >
            {b.title}
          </a>
        </li>
      ))}
    </ul>
  );
}

function UsedFor({ line }: { line: string | null }) {
  if (!line) return null;
  return <p className="mt-1 font-mono text-[12px] leading-5 text-muted">Used for · {line}</p>;
}

export function PathPanel({
  path,
  phases,
  latest,
}: {
  path: MathPathConfig;
  phases: MathPhaseState[] | null;
  latest: MathLog | null;
}) {
  if (!phases) {
    return <p className="font-mono text-[13px] text-muted">mathematics project not synced</p>;
  }
  const current = phases.findIndex((p) => !p.done);

  return (
    <div>
      <ol>
        {path.phases.map((cfg, i) => {
          const state = phases[i];
          const done = state?.done ?? false;
          const isCurrent = i === current;
          return (
            <li key={cfg.idx} className="py-3">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-[13px] text-muted">[{i + 1}]</span>
                <span
                  className={
                    done
                      ? "text-muted line-through"
                      : isCurrent
                        ? "font-medium text-ink"
                        : "text-ink"
                  }
                >
                  {state?.name ?? cfg.name}
                </span>
              </div>
              <div className="pl-[34px]">
                <Books books={cfg.books} />
                <UsedFor line={cfg.usedFor} />
                {isCurrent && state ? (
                  <div className="mt-3">
                    <div className="flex items-center gap-3">
                      <div className="flex w-full max-w-[320px] gap-[3px]" aria-hidden>
                        {Array.from({ length: state.tasksTotal }, (_, k) => (
                          <span
                            key={k}
                            className={`h-[3px] flex-1 ${k < state.tasksDone ? "bg-ink" : "bg-line"}`}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-[12px] text-muted">
                        {state.tasksDone}/{state.tasksTotal} tasks
                      </span>
                    </div>
                    {state.nextTask ? (
                      <p className="mt-2 text-[15px] leading-[22px]">
                        <span className="font-mono text-[12px] text-muted">Now:</span>{" "}
                        {state.nextTask}
                      </p>
                    ) : null}
                    {latest ? (
                      <p className="mt-1 text-[15px] leading-[22px]">
                        <span className="font-mono text-[12px] text-muted">Last logged:</span>{" "}
                        {latest.source} · {latest.problem}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {path.branches.length > 0 ? (
        <section className="mt-8">
          <h2 className={LABEL}>Side branches</h2>
          <ul className="mt-2">
            {path.branches.map((b) => (
              <li key={b.id} className="py-3">
                <p className="text-ink">{b.name}</p>
                <Books books={b.books} />
                <UsedFor line={b.usedFor} />
                <p className="mt-1 font-mono text-[12px] leading-5 text-muted">
                  branches off after [{b.after}]
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
