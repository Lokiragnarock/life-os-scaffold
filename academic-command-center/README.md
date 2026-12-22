# Academic Command Center

A study planner built around internal assessments. Add your subjects, split each into four assessments (CIAs), queue timed study blocks, and log what went wrong after each one.

Next.js 16, Tailwind 4, Supabase (Postgres and sign-in).

## Run

1. Create a Supabase project.
2. Run the two files in `supabase/migrations`, in order, in its SQL editor (or `npx supabase db push`).
3. Add yourself as a user under Authentication. The app has a sign-in page but no sign-up page.
4. Copy `.env.example` to `.env.local` and fill in the URL and anon key. The app does not use the service role key, so leave it out.
5. Start it:

```bash
npm install
npm run dev    # http://localhost:3000
```

The first screen sends you to Term-Zero to add subjects.

## Map

| Path | What it is |
| --- | --- |
| `src/app/(app)/page.tsx` | Dashboard: subjects, progress, recent blocks |
| `src/app/(app)/term-zero` | Setup: subjects, exam dates, topics, worksheets, study blocks |
| `src/app/(app)/schedule` | Exam timeline, calendar export, worksheet list |
| `src/app/(app)/blocks/[id]` | Timed study block with an error log |
| `src/app/(app)/packets` | Text summary per subject, ready to paste into an AI chat |
| `src/lib/notebooklm-prompts.ts` | Prompts that turn a syllabus into importable JSON |
| `supabase/migrations` | Tables and access rules: each user sees only their own rows |

The Ledger item in the menu is a placeholder. There are always four assessments per subject; the limit is in the first migration and `src/lib/syllabus-import.ts`.
