import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  LayoutDashboard,
  Plane,
  Settings,
  UserRound,
  Users,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "דשבורד", icon: LayoutDashboard },
  { href: "/schedule", label: "סידור עבודה", icon: ClipboardList },
  { href: "/requests", label: "הגשות עובדים", icon: CalendarCheck },
  { href: "/employees", label: "עובדים", icon: Users },
  { href: "/units", label: "יחידות", icon: Building2 },
  { href: "/reports", label: "דוחות", icon: BarChart3 },
  { href: "/settings", label: "הגדרות", icon: Settings },
  { href: "/my-schedule", label: "המשמרות שלי", icon: CalendarDays },
  { href: "/general-schedule", label: "סידור כללי", icon: CalendarRange },
  { href: "/leave-requests", label: "בקשות חופשה", icon: Plane },
  { href: "/profile", label: "פרופיל", icon: UserRound },
];

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
