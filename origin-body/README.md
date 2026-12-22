# Origin Body

The training section of Origin, as a standalone app: a dot-grid cover, a monthly habit grid, a quest list, and a skill tree where every exercise opens with what it is for and how to do it.

Next.js 16, Tailwind 4, Zustand. Progress is saved in localStorage.

## Run

```bash
npm install
npm run dev    # http://localhost:3456
npm run build  # static site in out/
```

## Map

| Path | What it is |
| --- | --- |
| `components/body/obsidian/HeroSection.tsx` | The cover |
| `components/body/obsidian/ObsidianLayout.tsx` | Dot grid, noise overlay, block cursor |
| `components/body/obsidian/SkillTree.tsx` | Skill tree map |
| `components/body/obsidian/FolderView.tsx` | Push, pull and legs folders: sets, reps, tempo and an ASCII diagram per exercise |
| `components/body/manifest/HabitGrid.tsx` | Monthly habit grid |
| `components/body/manifest/LivingManifest.tsx` | Active quests beside the habit grid |
| `components/body/manifest/SkillTreeFolders.tsx` | Exercise descriptions |
| `components/body/*.tsx` | Calendar, metrics form, radar, rank badge, XP bar |
| `lib/data.js` | Skill tree nodes and rank standards |
| `lib/trinityEngine.ts` | XP, levels and promotion exams |
| `lib/dailyStore.ts`, `questStore.ts` | Saved state |

The page shows the cover, skill tree, manifest, gym folders and exercise descriptions. The other components are included but not placed on the page.
