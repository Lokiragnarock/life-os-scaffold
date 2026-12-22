"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, AUTH_MAX_AGE, authToken, safeEqual } from "@/lib/auth";

export async function login(
  _prev: { error: string } | null,
  formData: FormData,
): Promise<{ error: string }> {
  const expected = process.env.HOMEBASE_PASSWORD;
  if (!expected) {
    if (process.env.NODE_ENV !== "production") redirect("/");
    return { error: "not configured" };
  }
  const given = formData.get("password");
  const [a, b] = await Promise.all([
    authToken(typeof given === "string" ? given : ""),
    authToken(expected),
  ]);
  if (!safeEqual(a, b)) return { error: "wrong password" };

  (await cookies()).set(AUTH_COOKIE, b, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: AUTH_MAX_AGE,
  });
  redirect("/");
}
