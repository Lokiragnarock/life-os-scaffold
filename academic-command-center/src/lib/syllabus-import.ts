// Shape of the JSON we ask NotebookLM to produce, and the parsing/validation
// that turns it into rows for subjects/branches/topics/worksheets/test_blocks.

export interface ImportTopic {
  name: string;
  bar_count: number;
}

export interface ImportWorksheet {
  label: string;
  location: string;
}

export interface ImportTest {
  type: "topic" | "section" | "mock";
  duration_min: number;
  topic_names: string[];
}

export interface ImportBranch {
  cia_number: 1 | 2 | 3 | 4;
  exam_date: string | null;
  topics: ImportTopic[];
  worksheets: ImportWorksheet[];
  tests: ImportTest[];
}

export interface ImportSubjectBundle {
  code: string;
  name: string;
  branches: ImportBranch[];
}

export interface ImportBranchContent {
  topics: ImportTopic[];
  worksheets: ImportWorksheet[];
  tests: ImportTest[];
}

export class SyllabusImportError extends Error {}

function asString(v: unknown, field: string): string {
  if (typeof v !== "string" || !v.trim()) throw new SyllabusImportError(`Missing or empty "${field}"`);
  return v.trim();
}

function asIntInRange(v: unknown, field: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new SyllabusImportError(`"${field}" must be a number between ${min} and ${max}`);
  }
  return Math.round(n);
}

function parseTopics(raw: unknown): ImportTopic[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((t, i) => ({
    name: asString((t as Record<string, unknown>)?.name, `topics[${i}].name`),
    bar_count: asIntInRange((t as Record<string, unknown>)?.bar_count ?? 1, `topics[${i}].bar_count`, 1, 5),
  }));
}

function parseWorksheets(raw: unknown): ImportWorksheet[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((w, i) => ({
    label: asString((w as Record<string, unknown>)?.label, `worksheets[${i}].label`),
    location: asString((w as Record<string, unknown>)?.location, `worksheets[${i}].location`),
  }));
}

function parseTests(raw: unknown): ImportTest[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((t, i) => {
    const obj = t as Record<string, unknown>;
    const type = obj?.type;
    if (type !== "topic" && type !== "section" && type !== "mock") {
      throw new SyllabusImportError(`tests[${i}].type must be "topic", "section", or "mock"`);
    }
    return {
      type,
      duration_min: asIntInRange(obj?.duration_min, `tests[${i}].duration_min`, 5, 240),
      topic_names: Array.isArray(obj?.topic_names) ? obj.topic_names.map((n, j) => asString(n, `tests[${i}].topic_names[${j}]`)) : [],
    };
  });
}

/** Parses the response from the one-shot "full subject" NotebookLM prompt. */
export function parseSubjectBundle(jsonText: string): ImportSubjectBundle {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new SyllabusImportError("That's not valid JSON — paste only the JSON NotebookLM returned, no extra prose.");
  }
  const obj = raw as Record<string, unknown>;
  const code = asString(obj.code, "code");
  const name = asString(obj.name, "name");
  const branchesRaw = Array.isArray(obj.branches) ? obj.branches : [];
  if (branchesRaw.length === 0) throw new SyllabusImportError('"branches" must be a non-empty array');

  const branches: ImportBranch[] = branchesRaw.map((b, i) => {
    const bo = b as Record<string, unknown>;
    const cia = asIntInRange(bo.cia_number, `branches[${i}].cia_number`, 1, 4) as 1 | 2 | 3 | 4;
    const exam = bo.exam_date;
    return {
      cia_number: cia,
      exam_date: typeof exam === "string" && exam.trim() ? exam.trim() : null,
      topics: parseTopics(bo.topics),
      worksheets: parseWorksheets(bo.worksheets),
      tests: parseTests(bo.tests),
    };
  });

  return { code: code.toUpperCase(), name, branches };
}

/** Parses the response from a per-branch step-by-step NotebookLM prompt. */
export function parseBranchContent(jsonText: string): ImportBranchContent {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new SyllabusImportError("That's not valid JSON — paste only the JSON NotebookLM returned, no extra prose.");
  }
  const obj = raw as Record<string, unknown>;
  return {
    topics: parseTopics(obj.topics),
    worksheets: parseWorksheets(obj.worksheets),
    tests: parseTests(obj.tests),
  };
}
