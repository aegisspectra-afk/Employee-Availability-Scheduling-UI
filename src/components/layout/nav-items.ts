import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  Clock3,
  LayoutDashboard,
  Plane,
  Repeat,
  Settings,
  Shield,
  UserRound,
  Users,
} from "lucide-react";
import type { Portal } from "@/lib/workforce/types";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const MANAGEMENT_NAV: NavItem[] = [
  { href: "/", label: "דשבורד", icon: LayoutDashboard },
  { href: "/general-schedule", label: "סידור כללי", icon: CalendarRange },
  { href: "/employees", label: "עובדים", icon: Users },
  { href: "/units", label: "יחידות", icon: Building2 },
  { href: "/requests", label: "זמינות", icon: CalendarCheck },
  { href: "/leave-requests", label: "חופשות", icon: Plane },
  { href: "/swaps", label: "החלפות", icon: Repeat },
  { href: "/attendance", label: "נוכחות", icon: Clock3 },
  { href: "/reports", label: "דוחות", icon: BarChart3 },
  { href: "/settings", label: "הגדרות", icon: Settings },
  { href: "/control-room", label: "מוקד", icon: Shield },
];

export const EMPLOYEE_NAV: NavItem[] = [
  { href: "/my-home", label: "בית", icon: LayoutDashboard },
  { href: "/my-schedule", label: "המשמרות שלי", icon: CalendarDays },
  { href: "/availability", label: "זמינות", icon: CalendarCheck },
  { href: "/my-leave-requests", label: "חופשות", icon: Plane },
  { href: "/swaps", label: "החלפות", icon: Repeat },
  { href: "/attendance", label: "נוכחות", icon: Clock3 },
  { href: "/profile", label: "פרופיל", icon: UserRound },
];

export const CONTROL_NAV: NavItem[] = [
  { href: "/control-room", label: "מוקד", icon: Shield },
];

export function navForPortal(portal: Portal | null): NavItem[] {
  if (portal === "employee") return EMPLOYEE_NAV;
  if (portal === "control_room") return CONTROL_NAV;
  if (portal === "management") return MANAGEMENT_NAV;
  return [];
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
