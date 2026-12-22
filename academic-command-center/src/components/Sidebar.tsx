"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/(app)/actions";

const navItems = [
  { href: "/", label: "Dashboard", icon: "dashboard", disabled: false },
  { href: "/term-zero", label: "Term-Zero", icon: "description", disabled: false },
  { href: "/schedule", label: "Schedule", icon: "calendar_month", disabled: false },
  { href: "/packets", label: "Packets", icon: "folder", disabled: false },
  { href: "#", label: "Ledger", icon: "book", disabled: true },
];

export function Sidebar({ email }: { email: string }) {
  const pathname = usePathname();

  return (
    <aside className="w-60 shrink-0 border-r border-surface-variant flex flex-col bg-surface-container-low h-screen sticky top-0">
      <div className="px-4 py-6 flex flex-col gap-6 h-full">
        <div className="flex items-center gap-2 px-1">
          <div className="w-8 h-8 rounded bg-surface-variant flex items-center justify-center text-on-surface-variant">
            <span className="material-symbols-outlined text-[18px]">workspace_premium</span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-label text-sm font-medium text-on-surface truncate">{email}</span>
            <span className="font-label text-xs text-on-surface-variant">Command Center</span>
          </div>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          <div className="px-1 py-2 text-xs font-label font-medium tracking-wide text-on-surface-variant uppercase">
            Menu
          </div>
          {navItems.map((item) => {
            const active = item.href === pathname;
            if (item.disabled) {
              return (
                <span
                  key={item.label}
                  className="flex items-center gap-2 px-2 py-2 rounded text-on-surface-variant opacity-50 cursor-not-allowed font-label text-sm"
                >
                  <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                  {item.label}
                </span>
              );
            }
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-2 px-2 py-2 rounded font-label text-sm transition-colors ${
                  active
                    ? "bg-surface-variant text-on-surface"
                    : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col gap-1 mt-auto pt-4 border-t border-surface-variant">
          <form action={signOut}>
            <button
              type="submit"
              className="w-full flex items-center gap-2 px-2 py-2 rounded hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors font-label text-sm"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
              Sign out
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
