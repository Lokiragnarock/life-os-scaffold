import { loadEnvConfig } from "@next/env";
import { Pool } from "pg";

loadEnvConfig(process.cwd());

const SEED = [
  {
    slug: "whitepaper",
    name: "Whitepaper",
    questId: "whitepaper",
    phases: [
      ["Outline", "outline"],
      ["Draft", "draft"],
      ["Review", "review"],
      ["Submit", "submit"],
    ],
  },
  {
    slug: "research-proposal",
    name: "Research proposal",
    questId: "proposal",
    phases: [
      ["Topic", "topic"],
      ["Literature review", "litreview"],
      ["Draft", "draft"],
      ["Submit", "submit"],
    ],
  },
  {
    slug: "linkedin",
    name: "LinkedIn",
    questId: "linkedin",
    phases: [
      ["First post", "post1"],
      ["3 posts", "post3"],
      ["10 posts", "post10"],
    ],
  },
] as const;

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  try {
    await client.query("begin");
    for (const [i, p] of SEED.entries()) {
      const { rows } = await client.query(
        `insert into projects (slug, name, sl_quest_id, sort, mindmap)
         values ($1, $2, $3, $4, $5)
         on conflict (slug) do update
           set name = excluded.name, sl_quest_id = excluded.sl_quest_id, sort = excluded.sort
         returning id`,
        [p.slug, p.name, p.questId, i, `# ${p.name}`],
      );
      const projectId = rows[0].id as string;
      for (const [j, [name, step]] of p.phases.entries()) {
        await client.query(
          `insert into phases (project_id, idx, name, sl_step_id)
           values ($1, $2, $3, $4)
           on conflict (project_id, idx) do update
             set name = excluded.name, sl_step_id = excluded.sl_step_id`,
          [projectId, j + 1, name, step],
        );
      }
      console.log(`${p.slug}: ${p.phases.length} phases`);
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
