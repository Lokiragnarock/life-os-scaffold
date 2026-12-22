import { readFileSync } from "node:fs";
import { loadEnvConfig } from "@next/env";
import { Pool } from "pg";

loadEnvConfig(process.cwd());

// Usage: npm run sl:import -- <export.json>
// Seeds sl_history from a localStorage export (key the-system/history/v1). Refuses if a row exists:
// Solo Leveling then unions its legacy data itself on first sync.
async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Usage: npm run sl:import -- <export.json>");
  const data = JSON.parse(readFileSync(file, "utf8"));
  if (!data || typeof data !== "object" || !Array.isArray(data.activities)) {
    throw new Error("Not a Solo Leveling history export");
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL });
  try {
    const { rowCount } = await pool.query(
      `insert into sl_history (id, data, updated_at) values ('default', $1, now()) on conflict (id) do nothing`,
      [data],
    );
    console.log(rowCount ? "imported" : "sl_history already has a row; nothing written");
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
