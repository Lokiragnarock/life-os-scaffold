import { notFound, redirect } from "next/navigation";
import { getBlockDetail } from "@/lib/data";
import { startBlock } from "./actions";
import { BlockExecution } from "./BlockExecution";

export default async function BlockPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let block = await getBlockDetail(id);
  if (!block) notFound();
  if (block.completed_at) redirect("/");

  if (!block.started_at) {
    await startBlock(id);
    block = await getBlockDetail(id);
    if (!block) notFound();
  }

  return <BlockExecution block={block} />;
}
