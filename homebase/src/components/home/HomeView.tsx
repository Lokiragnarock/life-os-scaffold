"use client";

import { headerDate } from "@/lib/dates";
import { HomeModeHost, useHomeMode } from "@/components/shell";
import { ExecutionView } from "./ExecutionView";
import { OverviewView } from "./OverviewView";
import type { HomeData } from "./types";

export function HomeView({ data }: { data: HomeData }) {
  const { shown, fading } = useHomeMode();

  return (
    <main className="mx-auto max-w-[1200px] px-12 pt-12 pb-24">
      <HomeModeHost />
      <p className="font-mono text-[13px] leading-[19px] text-muted">{headerDate(data.today)}</p>
      <div
        style={{ opacity: fading ? 0 : 1, transition: "opacity 75ms ease-out" }}
      >
        <h1 className="text-[40px] leading-[44px] font-semibold tracking-[-0.03em]">
          {shown === "execution" ? "Today" : "Overview"}
        </h1>
        {shown === "execution" ? <ExecutionView data={data} /> : <OverviewView data={data} />}
      </div>
    </main>
  );
}
