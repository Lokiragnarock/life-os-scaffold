import { getSubjectsWithStructure, getPendingTestBlocks } from "@/lib/data";
import { TermZeroWizard } from "./TermZeroWizard";

export default async function TermZeroPage() {
  const [subjects, pendingBlocks] = await Promise.all([getSubjectsWithStructure(), getPendingTestBlocks()]);

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-[1200px] mx-auto px-10 py-10 flex flex-col gap-8">
        <header>
          <h1 className="text-4xl font-bold font-heading text-on-surface mb-1 tracking-tight">
            Term-Zero Protocol
          </h1>
          <p className="text-lg font-body text-on-surface-variant">
            Build the static baseline. Run once per term.
          </p>
        </header>

        <TermZeroWizard subjects={subjects} pendingBlocks={pendingBlocks} />
      </div>
    </div>
  );
}
