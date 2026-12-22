import { getPacketsData } from "@/lib/data";
import { PacketsView } from "./PacketsView";

export default async function PacketsPage() {
  const { subjects, principles } = await getPacketsData();

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-[1000px] mx-auto px-10 py-10 flex flex-col gap-8">
        <header>
          <h1 className="text-4xl font-bold font-heading text-on-surface mb-1 tracking-tight">
            Context Packet
          </h1>
          <p className="text-lg font-body text-on-surface-variant">
            Compile the current mission state for an LLM session.
          </p>
        </header>

        <PacketsView subjects={subjects} principles={principles} />
      </div>
    </div>
  );
}
