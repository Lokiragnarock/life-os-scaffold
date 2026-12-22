import { createClient } from "@/lib/supabase/server";
import type { AuditEntry, BlockDetail, Principle, Subject, TestBlock } from "@/lib/types";

export async function getSubjectsWithStructure(): Promise<Subject[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subjects")
    .select(
      `id, code, name, created_at,
       branches:branches (
         id, subject_id, cia_number, exam_date, status,
         topics:topics (id, branch_id, name, bar_count, sort_order, covered),
         worksheets:worksheets (id, branch_id, label, location)
       )`
    )
    .order("code");

  if (error) throw error;

  return (data ?? []).map((s) => ({
    ...s,
    branches: (s.branches ?? [])
      .slice()
      .sort((a, b) => a.cia_number - b.cia_number)
      .map((b) => ({
        ...b,
        topics: (b.topics ?? []).slice().sort((a, c) => a.sort_order - c.sort_order),
        worksheets: b.worksheets ?? [],
      })),
  })) as Subject[];
}

const TEST_BLOCK_COLUMNS =
  "id, subject_id, branch_id, type, duration_min, topic_ids, sort_order, started_at, completed_at, label";

export async function getCompletedTestBlocks(): Promise<TestBlock[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("test_blocks")
    .select(TEST_BLOCK_COLUMNS)
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function getPendingTestBlocks(): Promise<TestBlock[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("test_blocks")
    .select(TEST_BLOCK_COLUMNS)
    .is("completed_at", null)
    .order("sort_order");

  if (error) throw error;
  return data ?? [];
}

export async function getBlockDetail(id: string): Promise<BlockDetail | null> {
  const supabase = await createClient();
  const { data: block, error } = await supabase
    .from("test_blocks")
    .select(
      `${TEST_BLOCK_COLUMNS},
       subject:subjects (code, name),
       branch:branches (cia_number)`
    )
    .eq("id", id)
    .single();

  if (error || !block) return null;

  const [{ data: topics }, { data: worksheets }] = await Promise.all([
    block.topic_ids.length > 0
      ? supabase.from("topics").select("id, name, bar_count, covered").in("id", block.topic_ids)
      : Promise.resolve({ data: [] }),
    supabase.from("worksheets").select("id, label, location").eq("branch_id", block.branch_id),
  ]);

  return { ...block, topics: topics ?? [], worksheets: worksheets ?? [] } as unknown as BlockDetail;
}

export interface PacketSubjectData {
  subject: { id: string; code: string; name: string };
  branch: { cia_number: number; exam_date: string | null } | null;
  coveredTopics: string[];
  pendingTopics: string[];
  worksheets: { label: string; location: string }[];
  auditEntries: AuditEntry[];
}

export async function getPacketsData(): Promise<{ subjects: PacketSubjectData[]; principles: Principle[] }> {
  const supabase = await createClient();
  const subjects = await getSubjectsWithStructure();

  const [{ data: principles }, { data: auditEntries }] = await Promise.all([
    supabase.from("principles").select("id, body, active, created_at").order("created_at"),
    supabase
      .from("audit_entries")
      .select("id, test_block_id, subject_id, failure_points, corrections, created_at")
      .order("created_at", { ascending: false }),
  ]);

  const entriesBySubject = new Map<string, AuditEntry[]>();
  for (const entry of auditEntries ?? []) {
    const list = entriesBySubject.get(entry.subject_id) ?? [];
    if (list.length < 5) list.push(entry);
    entriesBySubject.set(entry.subject_id, list);
  }

  const packetSubjects: PacketSubjectData[] = subjects.map((s) => {
    const active = s.branches.find((b) => b.status === "active") ?? s.branches[0] ?? null;
    const topics = active?.topics ?? [];
    return {
      subject: { id: s.id, code: s.code, name: s.name },
      branch: active ? { cia_number: active.cia_number, exam_date: active.exam_date } : null,
      coveredTopics: topics.filter((t) => t.covered).map((t) => t.name),
      pendingTopics: topics.filter((t) => !t.covered).map((t) => t.name),
      worksheets: (active?.worksheets ?? []).map((w) => ({ label: w.label, location: w.location })),
      auditEntries: entriesBySubject.get(s.id) ?? [],
    };
  });

  return { subjects: packetSubjects, principles: principles ?? [] };
}
