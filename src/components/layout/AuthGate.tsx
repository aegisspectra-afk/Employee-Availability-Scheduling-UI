"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/hooks/useSession";

const EMPLOYEE_PATHS = [
  "/my-home",
  "/my-schedule",
  "/availability",
  "/my-leave-requests",
  "/swaps",
  "/attendance",
  "/profile",
];

const CONTROL_PATHS = ["/control-room"];

export function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useSession();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.mustChangePassword && pathname !== "/password-change") {
      router.replace("/password-change");
      return;
    }
    if (user.portal === "employee" && !EMPLOYEE_PATHS.includes(pathname)) {
      router.replace("/my-home");
    }
    if (user.portal === "control_room" && !CONTROL_PATHS.includes(pathname)) {
      router.replace("/control-room");
    }
  }, [loading, user, pathname, router]);

  if (loading) return <p className="p-6 text-sm text-slate-500">טוען...</p>;
  if (!user) return null;
  if (user.portal === "employee" && !EMPLOYEE_PATHS.includes(pathname)) return null;
  if (user.portal === "control_room" && !CONTROL_PATHS.includes(pathname)) return null;
  return <>{children}</>;
}
