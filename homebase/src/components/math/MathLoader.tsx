import { getMathData } from "@/lib/data";
import { todayIST } from "@/lib/dates";
import path from "@/data/math/path.json";
import diagnostic from "@/data/math/diagnostic.json";
import type { MathDiagnosticConfig, MathPathConfig } from "@/lib/math";
import { MathView } from "./MathView";

export async function MathLoader() {
  const data = await getMathData();
  return (
    <MathView
      data={data}
      today={todayIST()}
      path={path as MathPathConfig}
      diagnostic={diagnostic as MathDiagnosticConfig}
    />
  );
}
