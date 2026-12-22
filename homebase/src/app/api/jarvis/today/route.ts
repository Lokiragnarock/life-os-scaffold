import { connection } from "next/server";
import { getJarvisToday, jarvisEnabled } from "@/lib/jarvis";

export async function GET() {
  await connection();
  if (!jarvisEnabled()) return new Response(null, { status: 404 });
  return Response.json(await getJarvisToday(), { headers: { "cache-control": "no-store" } });
}
