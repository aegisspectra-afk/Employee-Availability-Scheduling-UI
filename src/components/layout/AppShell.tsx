import { AppBottomNav } from "./AppBottomNav";
import { AppSidebar } from "./AppSidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <AppSidebar />
      <div className="min-w-0 flex-1 pb-24 md:pb-0">{children}</div>
      <AppBottomNav />
    </div>
  );
}
