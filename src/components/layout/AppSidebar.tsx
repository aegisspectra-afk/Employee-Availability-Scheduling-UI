"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { isNavActive, navForPortal } from "./nav-items";
import { useSession } from "@/hooks/useSession";
import { ROLE_LABELS } from "@/lib/workforce/rbac";

const SIDEBAR_SESSION_KEY = "g1-sidebar-collapsed";
const listeners = new Set<() => void>();

function subscribeSidebar(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

function sidebarCollapsed() {
  return window.sessionStorage.getItem(SIDEBAR_SESSION_KEY) === "1";
}

function serverSidebarCollapsed() {
  return false;
}

function setSidebarCollapsed(collapsed: boolean) {
  window.sessionStorage.setItem(SIDEBAR_SESSION_KEY, collapsed ? "1" : "0");
  for (const listener of listeners) listener();
}

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useSession();
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    sidebarCollapsed,
    serverSidebarCollapsed,
  );
  const items = navForPortal(user?.portal ?? null);

  return (
    <aside
      className={[
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-l border-blue-600 bg-white md:flex",
        collapsed ? "w-16" : "w-64",
      ].join(" ")}
    >
      <div className={collapsed ? "border-b border-slate-100 px-2 py-4" : "border-b border-slate-100 px-6 py-7"}>
        <div className={collapsed ? "flex flex-col items-center gap-2" : "flex items-center gap-2"}>
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-[11px] font-bold text-white"
            aria-label="לוגו G1"
          >
            G1
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold tracking-tight text-slate-900">G1 Workforce</p>
              <p className="text-xs text-slate-400">{user ? ROLE_LABELS[user.role] : "ניהול כוח אדם"}</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!collapsed)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "הרחבת סרגל הצד" : "מזעור סרגל הצד"}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            {collapsed ? (
              <PanelRightOpen className="h-4 w-4" aria-hidden />
            ) : (
              <PanelRightClose className="h-4 w-4" aria-hidden />
            )}
          </button>
        </div>
      </div>
      <nav
        aria-label="ניווט ראשי"
        className={collapsed ? "flex-1 space-y-1 overflow-y-auto px-2 py-4" : "flex-1 space-y-1 overflow-y-auto px-3 py-4"}
      >
        {items.map(({ href, label, icon: Icon }) => {
          const active = isNavActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              title={label}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={[
                "flex items-center rounded-xl py-2.5 text-sm transition-colors",
                collapsed ? "justify-center px-2" : "gap-3 px-3",
                active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100",
              ].join(" ")}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {!collapsed && label}
            </Link>
          );
        })}
      </nav>
      {user && !collapsed && (
        <div className="border-t border-slate-100 p-4">
          <p className="truncate text-sm font-medium text-slate-800">{user.displayName}</p>
          <button
            type="button"
            className="mt-2 text-xs text-blue-700"
            onClick={async () => {
              await fetch("/api/v1/auth/logout", { method: "POST" });
              router.push("/login");
              router.refresh();
            }}
          >
            יציאה
          </button>
        </div>
      )}
    </aside>
  );
}
