"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavActive, navForPortal } from "./nav-items";
import { useSession } from "@/hooks/useSession";

export function AppBottomNav() {
  const pathname = usePathname();
  const { user } = useSession();
  const items = navForPortal(user?.portal ?? null);

  return (
    <nav
      aria-label="ניווט ראשי"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
    >
      <div className="flex overflow-x-auto [&>a]:min-w-[76px] [&>a]:flex-1 [&>a]:shrink-0 [&>a]:text-center">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isNavActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={[
                "flex flex-col items-center gap-1 py-3 text-[11px]",
                active ? "font-semibold text-blue-700" : "text-slate-500",
              ].join(" ")}
            >
              <Icon className="h-5 w-5" aria-hidden />
              <span className="whitespace-nowrap">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
