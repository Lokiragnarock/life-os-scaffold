// Copy-paste prompt templates for pulling structured syllabus data out of a
// NotebookLM notebook. NotebookLM has no API, so these are meant to be run
// by hand in the NotebookLM chat panel; the JSON it returns gets pasted back
// into the Term-Zero import box.

export const ONE_SHOT_PROMPT = `You have my syllabus loaded as a source. I need the full structure as JSON so I can import it into my study tracker. Output ONLY a JSON object — no prose, no markdown fences, no explanation — in exactly this shape:

{
  "code": "<short subject code, e.g. CS301>",
  "name": "<full subject name>",
  "branches": [
    {
      "cia_number": 1,
      "exam_date": "YYYY-MM-DD or null if not stated",
      "topics": [
        { "name": "<topic/unit name>", "bar_count": <1-5, your estimate of how many practice passes this topic needs given its depth/weight> }
      ],
      "worksheets": [
        { "label": "<short recognizable name, e.g. 'Unit 1 notes'>", "location": "<the source/document title as it appears in this notebook>" }
      ],
      "tests": [
        { "type": "topic" | "section", "duration_min": <realistic minutes>, "topic_names": ["<must match a topic name above>"] }
      ]
    }
  ]
}

Rules:
- Always produce exactly 4 entries in "branches" (cia_number 1 through 4), splitting the syllabus's units/modules evenly across them even if the source material doesn't literally use the phrase "CIA".
- Leave "exam_date" null if no date is mentioned. Do not invent dates.
- "tests": for each branch, include one "section" test covering the whole branch and one "topic" test for each topic whose bar_count is 3 or higher. Keep topic tests 15-30 min and section tests 45-90 min.
- If a branch has no worksheets or tests you can identify, use an empty array — don't omit the key.`;

export function branchContentPrompt(subjectCode: string, subjectName: string, ciaNumber: number): string {
  return `Using the syllabus for ${subjectCode} (${subjectName}) in this notebook, focus only on the portion that corresponds to CIA ${ciaNumber} of 4 (roughly the ${ciaNumber === 1 ? "first" : ciaNumber === 2 ? "second" : ciaNumber === 3 ? "third" : "fourth"} quarter of the syllabus by unit/module order). Output ONLY a JSON object — no prose, no markdown fences — in exactly this shape:

{
  "topics": [
    { "name": "<topic/unit name>", "bar_count": <1-5, your estimate of how many practice passes this topic needs given its depth/weight> }
  ],
  "worksheets": [
    { "label": "<short recognizable name, e.g. 'Unit ${ciaNumber} notes'>", "location": "<the source/document title as it appears in this notebook>" }
  ],
  "tests": [
    { "type": "topic" | "section", "duration_min": <realistic minutes>, "topic_names": ["<must match a topic name above>"] }
  ]
}

Rules:
- List topics in the order they appear in the syllabus.
- Include one "section" test covering all topics here, and one "topic" test for each topic with bar_count >= 3.
- Use empty arrays for anything you can't find — don't omit keys.`;
}

export const SUBJECT_LIST_PROMPT = `List every subject/course covered by the sources in this notebook, with its CIA (internal assessment) exam schedule if mentioned. Output ONLY a JSON array — no prose, no markdown fences — in exactly this shape:

[
  { "code": "<short subject code, e.g. CS301>", "name": "<full subject name>" }
]

One entry per subject. Don't include topics or branches here — just the subject list.`;
