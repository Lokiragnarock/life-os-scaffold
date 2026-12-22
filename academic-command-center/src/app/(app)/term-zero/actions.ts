"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  parseSubjectBundle,
  parseBranchContent,
  SyllabusImportError,
  type ImportBranchContent,
} from "@/lib/syllabus-import";

export async function createSubject(formData: FormData) {
  const supabase = await createClient();
  const code = String(formData.get("code") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!code || !name) return;

  const { data: subject, error } = await supabase
    .from("subjects")
    .insert({ code, name })
    .select("id")
    .single();
  if (error || !subject) return;

  const branchRows = [1, 2, 3, 4].map((n) => ({
    subject_id: subject.id,
    cia_number: n,
    exam_date: (formData.get(`exam_date_${n}`) as string) || null,
    status: n === 1 ? "active" : "pending",
  }));
  await supabase.from("branches").insert(branchRows);

  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function deleteSubject(subjectId: string) {
  const supabase = await createClient();
  await supabase.from("subjects").delete().eq("id", subjectId);
  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function addTopic(formData: FormData) {
  const supabase = await createClient();
  const branchId = String(formData.get("branch_id"));
  const name = String(formData.get("name") ?? "").trim();
  const barCount = Number(formData.get("bar_count") ?? 1) || 1;
  if (!name) return;

  const { count } = await supabase
    .from("topics")
    .select("id", { count: "exact", head: true })
    .eq("branch_id", branchId);

  await supabase.from("topics").insert({
    branch_id: branchId,
    name,
    bar_count: barCount,
    sort_order: count ?? 0,
  });
  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function deleteTopic(topicId: string) {
  const supabase = await createClient();
  await supabase.from("topics").delete().eq("id", topicId);
  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function toggleTopicCovered(topicId: string, covered: boolean) {
  const supabase = await createClient();
  await supabase.from("topics").update({ covered }).eq("id", topicId);
  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function addWorksheet(formData: FormData) {
  const supabase = await createClient();
  const branchId = String(formData.get("branch_id"));
  const label = String(formData.get("label") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  if (!label || !location) return;

  await supabase.from("worksheets").insert({ branch_id: branchId, label, location });
  revalidatePath("/term-zero");
}

export async function deleteWorksheet(worksheetId: string) {
  const supabase = await createClient();
  await supabase.from("worksheets").delete().eq("id", worksheetId);
  revalidatePath("/term-zero");
}

export async function setBranchStatus(branchId: string, status: "pending" | "active" | "done") {
  const supabase = await createClient();
  await supabase.from("branches").update({ status }).eq("id", branchId);
  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function commitBaseline() {
  redirect("/");
}

// ── Step 4: Block Schedule ──────────────────────────────────────

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/** Regenerates the not-yet-started queue for a branch from its topics (idempotent — leaves in-progress/completed blocks alone). */
export async function generateBlockQueue(branchId: string, subjectId: string) {
  const supabase = await createClient();
  const { data: topics } = await supabase
    .from("topics")
    .select("id, name, bar_count")
    .eq("branch_id", branchId)
    .order("sort_order");
  const topicList = topics ?? [];
  if (topicList.length === 0) return;

  await supabase
    .from("test_blocks")
    .delete()
    .eq("branch_id", branchId)
    .is("started_at", null)
    .is("completed_at", null);

  const rows: {
    subject_id: string;
    branch_id: string;
    type: string;
    duration_min: number;
    topic_ids: string[];
    label: string;
    sort_order: number;
  }[] = [];
  let order = 0;

  for (const group of chunk(topicList, 3)) {
    for (const topic of group) {
      rows.push({
        subject_id: subjectId,
        branch_id: branchId,
        type: "topic",
        duration_min: Math.max(15, topic.bar_count * 15),
        topic_ids: [topic.id],
        label: `Topic Test · ${topic.name}`,
        sort_order: order++,
      });
    }
    const bars = group.reduce((sum, t) => sum + t.bar_count, 0);
    rows.push({
      subject_id: subjectId,
      branch_id: branchId,
      type: "section",
      duration_min: Math.max(30, bars * 15),
      topic_ids: group.map((t) => t.id),
      label: `Section Test · ${group[0].name}${group.length > 1 ? ` – ${group[group.length - 1].name}` : ""}`,
      sort_order: order++,
    });
  }

  const totalBars = topicList.reduce((sum, t) => sum + t.bar_count, 0);
  rows.push({
    subject_id: subjectId,
    branch_id: branchId,
    type: "mock",
    duration_min: Math.max(60, totalBars * 15),
    topic_ids: topicList.map((t) => t.id),
    label: "Branch Mock Exam",
    sort_order: order++,
  });

  await supabase.from("test_blocks").insert(rows);
  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function addBlock(branchId: string, subjectId: string) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("test_blocks")
    .select("id", { count: "exact", head: true })
    .eq("branch_id", branchId);

  await supabase.from("test_blocks").insert({
    subject_id: subjectId,
    branch_id: branchId,
    type: "topic",
    duration_min: 15,
    topic_ids: [],
    label: "New block",
    sort_order: count ?? 0,
  });
  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function updateBlockLabel(blockId: string, label: string) {
  const supabase = await createClient();
  await supabase.from("test_blocks").update({ label }).eq("id", blockId);
  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function adjustBlockDuration(blockId: string, deltaMin: number) {
  const supabase = await createClient();
  const { data: block } = await supabase
    .from("test_blocks")
    .select("duration_min")
    .eq("id", blockId)
    .single();
  if (!block) return;

  await supabase
    .from("test_blocks")
    .update({ duration_min: Math.max(5, block.duration_min + deltaMin) })
    .eq("id", blockId);
  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function deleteBlock(blockId: string) {
  const supabase = await createClient();
  await supabase.from("test_blocks").delete().eq("id", blockId);
  revalidatePath("/term-zero");
  revalidatePath("/");
}

export async function reorderBlocks(orderedIds: string[]) {
  const supabase = await createClient();
  await Promise.all(
    orderedIds.map((id, index) => supabase.from("test_blocks").update({ sort_order: index }).eq("id", id))
  );
  revalidatePath("/term-zero");
  revalidatePath("/");
}

// ── NotebookLM syllabus import ──────────────────────────────────

type ImportResult = { ok: true } | { error: string };

async function insertBranchContent(
  supabase: Awaited<ReturnType<typeof createClient>>,
  branchId: string,
  subjectId: string,
  content: ImportBranchContent
) {
  const { data: existingTopics } = await supabase
    .from("topics")
    .select("id, name")
    .eq("branch_id", branchId);
  const nameToId = new Map((existingTopics ?? []).map((t) => [t.name, t.id as string]));

  if (content.topics.length > 0) {
    const startOrder = existingTopics?.length ?? 0;
    const { data: insertedTopics } = await supabase
      .from("topics")
      .insert(
        content.topics.map((t, i) => ({
          branch_id: branchId,
          name: t.name,
          bar_count: t.bar_count,
          sort_order: startOrder + i,
        }))
      )
      .select("id, name");
    for (const t of insertedTopics ?? []) nameToId.set(t.name, t.id as string);
  }

  if (content.worksheets.length > 0) {
    await supabase.from("worksheets").insert(
      content.worksheets.map((w) => ({ branch_id: branchId, label: w.label, location: w.location }))
    );
  }

  if (content.tests.length > 0) {
    const rows = content.tests.map((t) => ({
      subject_id: subjectId,
      branch_id: branchId,
      type: t.type,
      duration_min: t.duration_min,
      topic_ids: t.topic_names.map((n) => nameToId.get(n)).filter((id): id is string => Boolean(id)),
    }));
    await supabase.from("test_blocks").insert(rows);
  }
}

/** One-shot import: full subject + its 4 branches + topics/worksheets/tests, from a single NotebookLM JSON response. */
export async function importSubjectBundle(jsonText: string): Promise<ImportResult> {
  let bundle;
  try {
    bundle = parseSubjectBundle(jsonText);
  } catch (err) {
    return { error: err instanceof SyllabusImportError ? err.message : "Couldn't parse that JSON." };
  }

  const supabase = await createClient();
  const { data: subject, error: subjectError } = await supabase
    .from("subjects")
    .insert({ code: bundle.code, name: bundle.name })
    .select("id")
    .single();
  if (subjectError || !subject) {
    return { error: subjectError?.message ?? "Couldn't create the subject (maybe the code already exists?)." };
  }

  for (const branch of bundle.branches) {
    const { data: branchRow, error: branchError } = await supabase
      .from("branches")
      .insert({
        subject_id: subject.id,
        cia_number: branch.cia_number,
        exam_date: branch.exam_date,
        status: branch.cia_number === 1 ? "active" : "pending",
      })
      .select("id")
      .single();
    if (branchError || !branchRow) continue;
    await insertBranchContent(supabase, branchRow.id, subject.id, branch);
  }

  revalidatePath("/term-zero");
  revalidatePath("/");
  return { ok: true };
}

/** Step-by-step import: fills topics/worksheets/tests for one already-existing branch from a NotebookLM JSON response. */
export async function importBranchContentAction(
  branchId: string,
  subjectId: string,
  jsonText: string
): Promise<ImportResult> {
  let content;
  try {
    content = parseBranchContent(jsonText);
  } catch (err) {
    return { error: err instanceof SyllabusImportError ? err.message : "Couldn't parse that JSON." };
  }

  const supabase = await createClient();
  await insertBranchContent(supabase, branchId, subjectId, content);

  revalidatePath("/term-zero");
  revalidatePath("/");
  return { ok: true };
}
