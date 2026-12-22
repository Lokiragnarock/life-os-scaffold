"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function startBlock(blockId: string) {
  const supabase = await createClient();
  const { data: block } = await supabase
    .from("test_blocks")
    .select("started_at")
    .eq("id", blockId)
    .single();

  if (block && !block.started_at) {
    await supabase
      .from("test_blocks")
      .update({ started_at: new Date().toISOString() })
      .eq("id", blockId);
  }
  revalidatePath(`/blocks/${blockId}`);
}

export async function abandonBlock(blockId: string) {
  const supabase = await createClient();
  await supabase.from("test_blocks").update({ started_at: null }).eq("id", blockId);
  revalidatePath("/");
  redirect("/");
}

export async function completeBlock(blockId: string, checkedTopicIds: string[]) {
  const supabase = await createClient();
  const { data: block } = await supabase
    .from("test_blocks")
    .select("branch_id")
    .eq("id", blockId)
    .single();
  if (!block) return;

  await supabase
    .from("test_blocks")
    .update({ completed_at: new Date().toISOString() })
    .eq("id", blockId);

  if (checkedTopicIds.length > 0) {
    await supabase.from("topics").update({ covered: true }).in("id", checkedTopicIds);
  }

  const { data: branchTopics } = await supabase
    .from("topics")
    .select("covered")
    .eq("branch_id", block.branch_id);
  const allCovered = (branchTopics ?? []).length > 0 && (branchTopics ?? []).every((t) => t.covered);

  if (allCovered) {
    const { data: branch } = await supabase
      .from("branches")
      .select("subject_id, cia_number")
      .eq("id", block.branch_id)
      .single();
    await supabase.from("branches").update({ status: "done" }).eq("id", block.branch_id);
    if (branch) {
      await supabase
        .from("branches")
        .update({ status: "active" })
        .eq("subject_id", branch.subject_id)
        .eq("cia_number", branch.cia_number + 1)
        .eq("status", "pending");
    }
  }

  revalidatePath("/");
  revalidatePath("/term-zero");
  redirect("/");
}
