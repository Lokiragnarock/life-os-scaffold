export type BranchStatus = "pending" | "active" | "done";
export type TestBlockType = "topic" | "section" | "mock";
export type BlockStatus = "pending" | "in_progress" | "done";

export interface Topic {
  id: string;
  branch_id: string;
  name: string;
  bar_count: number;
  sort_order: number;
  covered: boolean;
}

export interface Worksheet {
  id: string;
  branch_id: string;
  label: string;
  location: string;
}

export interface Branch {
  id: string;
  subject_id: string;
  cia_number: number;
  exam_date: string | null;
  status: BranchStatus;
  topics: Topic[];
  worksheets: Worksheet[];
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  created_at: string;
  branches: Branch[];
}

export interface TestBlock {
  id: string;
  subject_id: string;
  branch_id: string;
  type: TestBlockType;
  duration_min: number;
  topic_ids: string[];
  sort_order: number;
  started_at: string | null;
  completed_at: string | null;
  label: string | null;
}

export function blockStatus(block: Pick<TestBlock, "started_at" | "completed_at">): BlockStatus {
  if (block.completed_at) return "done";
  if (block.started_at) return "in_progress";
  return "pending";
}

export interface BlockTopic {
  id: string;
  name: string;
  bar_count: number;
  covered: boolean;
}

export interface BlockWorksheet {
  id: string;
  label: string;
  location: string;
}

export interface BlockDetail extends TestBlock {
  subject: { code: string; name: string };
  branch: { cia_number: number };
  topics: BlockTopic[];
  worksheets: BlockWorksheet[];
}

export interface Principle {
  id: string;
  body: string;
  active: boolean;
  created_at: string;
}

export interface AuditEntry {
  id: string;
  test_block_id: string | null;
  subject_id: string;
  failure_points: string;
  corrections: string | null;
  created_at: string;
}
