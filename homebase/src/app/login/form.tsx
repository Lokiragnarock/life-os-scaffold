"use client";

import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="flex flex-col gap-2">
      <label
        htmlFor="password"
        className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted"
      >
        {state?.error ?? "Password"}
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoFocus
        autoComplete="current-password"
        disabled={pending}
        className="w-72 rounded-sm border border-line bg-surface px-3 py-2 text-[17px] text-ink outline-none focus:border-ink"
      />
    </form>
  );
}
