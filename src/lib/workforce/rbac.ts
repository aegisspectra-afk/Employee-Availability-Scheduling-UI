import type { Portal, RoleCode, SessionUser } from "./types";

export const ROLE_LABELS: Record<RoleCode, string> = {
  vp: "סמנכ״ל",
  national_ops_manager: "מנהל מבצעים ארצי",
  regional_ops_manager: "מנהל מבצעים מרחבי",
  patrol_manager: "מנהל סיור",
  patrol_officer: "סייר",
  control_room: "מוקד",
};

export function portalForRole(role: RoleCode): Portal {
  if (role === "patrol_officer") return "employee";
  if (role === "control_room") return "control_room";
  return "management";
}

export function isManagementRole(role: RoleCode): boolean {
  return portalForRole(role) === "management";
}

export function canAccessOrganization(user: SessionUser, organizationId: string): boolean {
  if (user.role === "vp" || user.role === "national_ops_manager") return true;
  return user.organizationIds.includes(organizationId);
}

export function canAccessUnit(user: SessionUser, organizationId: string, unitId: string): boolean {
  if (!canAccessOrganization(user, organizationId)) return false;
  if (user.role === "patrol_manager") return user.unitIds.includes(unitId);
  return true;
}

export function canEditSchedule(user: SessionUser, organizationId: string, unitId: string): boolean {
  if (!canAccessUnit(user, organizationId, unitId)) return false;
  return (
    user.role === "vp" ||
    user.role === "national_ops_manager" ||
    user.role === "regional_ops_manager" ||
    user.role === "patrol_manager"
  );
}

export function canPublishSchedule(user: SessionUser, organizationId: string, unitId?: string): boolean {
  if (unitId) return canEditSchedule(user, organizationId, unitId);
  return (
    user.role === "vp" ||
    user.role === "national_ops_manager" ||
    user.role === "regional_ops_manager" ||
    user.role === "patrol_manager"
  );
}

export function canDecideLeave(
  user: SessionUser,
  organizationId: string,
  unitId: string | null,
): boolean {
  if (!canAccessOrganization(user, organizationId)) return false;
  if (user.role === "vp" || user.role === "national_ops_manager") return true;
  if (user.role === "regional_ops_manager") return true;
  if (user.role === "patrol_manager") return Boolean(unitId && user.unitIds.includes(unitId));
  return false;
}

export function canProvision(user: SessionUser): boolean {
  return user.capabilities.includes("employees.account.provision");
}

export function homePath(user: SessionUser): string {
  if (user.mustChangePassword) return "/password-change";
  if (user.portal === "employee") return "/my-home";
  if (user.portal === "control_room") return "/control-room";
  return "/";
}
