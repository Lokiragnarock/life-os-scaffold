import {
  type AnyPgColumn,
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  goal: text("goal"),
  slQuestId: text("sl_quest_id").unique(),
  status: text("status", { enum: ["active", "parked", "done"] })
    .notNull()
    .default("active"),
  sort: integer("sort").notNull().default(0),
  mindmap: text("mindmap").notNull().default(""),
  sketch: jsonb("sketch"),
  vaultPath: text("vault_path"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const phases = pgTable(
  "phases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    idx: integer("idx").notNull(),
    name: text("name").notNull(),
    slStepId: text("sl_step_id"),
    doneAt: timestamp("done_at", { withTimezone: true }),
  },
  (t) => [unique("phases_project_id_idx_unique").on(t.projectId, t.idx)],
);

export const tasks = pgTable("tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  parentId: uuid("parent_id").references((): AnyPgColumn => tasks.id, {
    onDelete: "cascade",
  }),
  projectId: uuid("project_id").references(() => projects.id, {
    onDelete: "set null",
  }),
  phaseId: uuid("phase_id").references(() => phases.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  core: text("core"),
  today: text("today"),
  due: date("due"),
  estMin: integer("est_min"),
  doneAt: timestamp("done_at", { withTimezone: true }),
  sort: integer("sort").notNull().default(0),
  vaultRef: text("vault_ref").unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const notes = pgTable("notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  vaultSynced: boolean("vault_synced").notNull().default(false),
});

/** Solo Leveling's History (player logs only), one row. Craft milestones live in phases.done_at instead. */
export const slHistory = pgTable("sl_history", {
  id: text("id").primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const mathLog = pgTable("math_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  day: date("day").notNull(),
  source: text("source").notNull(),
  problem: text("problem").notNull(),
  status: text("status", { enum: ["solved", "stuck"] }).notNull(),
  minutes: integer("minutes").notNull().default(0),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const mathAttempts = pgTable("math_attempts", {
  id: uuid("id").primaryKey().defaultRandom(),
  startedAt: timestamp("started_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  marks: jsonb("marks").$type<Record<string, "right" | "wrong" | "skip">>().notNull().default({}),
  scores: jsonb("scores").$type<Record<string, { right: number; total: number }>>(),
  weakest: text("weakest"),
});

export type Task = typeof tasks.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Phase = typeof phases.$inferSelect;
export type Note = typeof notes.$inferSelect;
export type MathLog = typeof mathLog.$inferSelect;
export type MathAttempt = typeof mathAttempts.$inferSelect;
