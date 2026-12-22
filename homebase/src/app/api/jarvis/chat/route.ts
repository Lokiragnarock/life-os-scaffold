import { connection } from "next/server";
import { allowedCwd, buildPrompt, chatStream, jarvisEnabled, validSessionId } from "@/lib/jarvis";

export async function POST(request: Request) {
  await connection();
  if (!jarvisEnabled()) return new Response(null, { status: 404 });

  let body: Record<string, unknown>;
  try {
    const raw = await request.json();
    if (typeof raw !== "object" || raw === null) throw new Error();
    body = raw as Record<string, unknown>;
  } catch {
    return Response.json({ error: "bad json" }, { status: 400 });
  }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 8000) return Response.json({ error: "bad message" }, { status: 400 });
  if (body.sessionId !== undefined && body.sessionId !== null && !validSessionId(body.sessionId)) {
    return Response.json({ error: "bad session" }, { status: 400 });
  }
  const cwd = await allowedCwd(typeof body.cwd === "string" ? body.cwd : undefined);
  if (!cwd) return Response.json({ error: "folder not allowed" }, { status: 400 });

  const prompt = await buildPrompt(body.challenge === true);
  const stream = chatStream({
    message,
    sessionId: typeof body.sessionId === "string" ? body.sessionId : undefined,
    cwd,
    prompt,
    signal: request.signal,
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
