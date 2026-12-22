"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function addPrinciple(formData: FormData) {
  const supabase = await createClient();
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return;

  await supabase.from("principles").insert({ body });
  revalidatePath("/packets");
}

export async function togglePrinciple(principleId: string, active: boolean) {
  const supabase = await createClient();
  await supabase.from("principles").update({ active }).eq("id", principleId);
  revalidatePath("/packets");
}
