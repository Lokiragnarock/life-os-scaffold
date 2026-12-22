import { asc } from "drizzle-orm";
import { db } from "@/db";
import { tasks } from "@/db/schema";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validDate(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export async function GET() {
  const rows = await db.select().from(tasks).orderBy(asc(tasks.createdAt));
  return Response.json(rows);
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const title = typeof body?.title === "string" ? body.title.trim() : "";
  if (!title) {
    return Response.json({ error: "title is required" }, { status: 400 });
  }

  const optional = (v: unknown) => (typeof v === "string" && v ? v : null);
  const parentId = optional(body.parentId);
  const due = optional(body.due);

  if (parentId && !UUID.test(parentId)) {
    return Response.json({ error: "parentId must be a uuid" }, { status: 400 });
  }
  if (due && !validDate(due)) {
    return Response.json({ error: "due must be YYYY-MM-DD" }, { status: 400 });
  }

  try {
    const [row] = await db
      .insert(tasks)
      .values({
        title,
        parentId,
        core: optional(body.core),
        today: optional(body.today),
        due,
      })
      .returning();
    return Response.json(row, { status: 201 });
  } catch (e) {
    if ((e as { code?: string })?.code === "23503") {
      return Response.json({ error: "parent task not found" }, { status: 400 });
    }
    throw e;
  }
}
