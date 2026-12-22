import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProjectView } from "@/components/project/project-view";
import { getProject } from "@/lib/data";
import { todayIST } from "@/lib/dates";

async function Project({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getProject(slug);
  if (!data) notFound();
  return <ProjectView {...data} today={todayIST()} />;
}

export default function Page(props: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-[1200px] px-12 pt-8" />}>
      <Project params={props.params} />
    </Suspense>
  );
}
