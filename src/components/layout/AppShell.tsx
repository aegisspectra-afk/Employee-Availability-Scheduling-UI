"use client";

import { usePathname } from "next/navigation";
import { AppBottomNav } from "./AppBottomNav";
import { AppSidebar } from "./AppSidebar";
import { AuthGate } from "./AuthGate";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const bare = pathname === "/login" || pathname === "/password-change";
  if (bare) return <>{children}</>;
  return (
    <div className="flex min-h-dvh">
      <AppSidebar />
      <div className="min-w-0 flex-1 pb-24 md:pb-0">
        <AuthGate>{children}</AuthGate>
      </div>
      <AppBottomNav />
    </div>
  );
}
