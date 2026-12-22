"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm border border-neutral-300 bg-white p-8"
      >
        <h1 className="mb-1 text-sm font-bold uppercase tracking-widest text-neutral-900">
          Command Center
        </h1>
        <p className="mb-6 text-xs text-neutral-500">Sign in to continue.</p>

        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
          Email
        </label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="mb-4 w-full border border-neutral-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
        />

        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
          Password
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="mb-6 w-full border border-neutral-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
        />

        {error && <p className="mb-4 text-xs text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-neutral-900 py-2 text-xs font-bold uppercase tracking-widest text-white hover:bg-amber-600 disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
