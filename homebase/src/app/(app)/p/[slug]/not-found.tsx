import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-[1200px] px-12 pt-8">
      <Link
        href="/"
        className="font-mono text-[13px] leading-5 text-muted hover:text-ink"
      >
        ← Home
      </Link>
      <h1 className="mt-2 text-[40px] leading-[44px] font-semibold tracking-[-0.03em]">
        No such project
      </h1>
    </main>
  );
}
