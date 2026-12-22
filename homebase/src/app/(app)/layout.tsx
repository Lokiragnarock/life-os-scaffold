import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { JarvisView } from "@/components/jarvis/JarvisView";
import { MathLoader } from "@/components/math/MathLoader";

export default function AppLayout({ children }: LayoutProps<"/">) {
  const mathOn = process.env.NEXT_PUBLIC_HOMEBASE_MATH === "1";
  // Server-only: lets the Solo Leveling and AHH iframes sync without a separate sign-in.
  return (
    <Shell
      slSyncToken={process.env.SL_SYNC_TOKEN}
      ahhSyncKey={process.env.AHH_SYNC_KEY}
      math={
        mathOn ? (
          <Suspense fallback={<div className="h-[160px]" />}>
            <MathLoader />
          </Suspense>
        ) : null
      }
      jarvis={process.env.NEXT_PUBLIC_HOMEBASE_JARVIS === "1" ? <JarvisView /> : null}
    >
      {children}
    </Shell>
  );
}
