export function StatusStrip({
  daysToExam,
  blocksCompleted,
}: {
  daysToExam: number | null;
  blocksCompleted: number;
}) {
  const today = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="w-full h-8 flex items-center px-6 bg-surface-container-low border-b border-surface-variant justify-between text-on-surface-variant shrink-0">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[14px]">speed</span>
        <span className="font-label text-xs uppercase tracking-wider">
          {daysToExam !== null ? `${daysToExam} DAYS TO NEXT EXAM` : "NO EXAM SCHEDULED"}
        </span>
      </div>
      <div className="font-label text-xs uppercase tracking-wider hidden md:block">
        {today.toUpperCase()} | {blocksCompleted} BLOCKS COMPLETED
      </div>
    </div>
  );
}
