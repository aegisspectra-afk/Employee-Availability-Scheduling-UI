import type {
  EmployeeRecord,
  EmploymentStatusCode,
  OperationalStatusCode,
  SessionUser,
  WorkforceState,
} from "./types";
import { israelNow, leaveOverlapsShift, shiftContainsNow, shiftInterval } from "./time";
import { wallClockMinutes } from "@/lib/roster/time";

const EMPLOYMENT_ALIASES: Record<string, EmploymentStatusCode> = {
  active: "ACTIVE",
  ACTIVE: "ACTIVE",
  inactive: "INACTIVE",
  INACTIVE: "INACTIVE",
  on_leave: "ON_LEAVE",
  ON_LEAVE: "ON_LEAVE",
  suspended: "SUSPENDED",
  SUSPENDED: "SUSPENDED",
  terminated: "TERMINATED",
  TERMINATED: "TERMINATED",
};

export function normalizeEmploymentStatus(value: string | null | undefined): EmploymentStatusCode | null {
  if (!value) return null;
  return EMPLOYMENT_ALIASES[value] ?? null;
}

export function canViewEmergencyContact(user: SessionUser): boolean {
  return user.role === "vp" || user.role === "national_ops_manager" || user.capabilities.includes("capability.admin");
}

export function operationalStatus(state: WorkforceState, employee: EmployeeRecord): OperationalStatusCode {
  const employment = normalizeEmploymentStatus(employee.employmentStatus);
  if (employee.archived || employment === "INACTIVE" || employment === "SUSPENDED" || employment === "TERMINATED") {
    return "UNAVAILABLE";
  }

  const now = israelNow();
  const onDuty = state.assignments.some((assignment) => {
    if (assignment.employeeId !== employee.id || assignment.state !== "published") return false;
    const shift = state.shifts.find((item) => item.id === assignment.shiftId);
    return Boolean(shift && !shift.cancelled && shift.published && shiftContainsNow(shift.startDate, shift.startTime, shift.endTime));
  });
  if (onDuty) return "ON_DUTY";

  const onLeave = state.leave.some(
    (leave) =>
      leave.employeeId === employee.id &&
      leave.status === "approved" &&
      leaveOverlapsShift(leave.startsAt, leave.endsAt, now.date, "00:00", "23:59"),
  );
  if (onLeave || employment === "ON_LEAVE") return "UNAVAILABLE";

  const unavailableToday = state.availability.some(
    (window) => window.employeeId === employee.id && window.workDate === now.date && window.status === "unavailable",
  );
  if (unavailableToday) return "UNAVAILABLE";

  const nowMinutes = wallClockMinutes(now.date, now.time);
  const assigned = state.assignments.some((assignment) => {
    if (assignment.employeeId !== employee.id || assignment.state !== "published") return false;
    const shift = state.shifts.find((item) => item.id === assignment.shiftId);
    if (!shift || shift.cancelled || !shift.published) return false;
    return shiftInterval(shift.startDate, shift.startTime, shift.endTime).end >= nowMinutes;
  });
  if (assigned) return "ASSIGNED";

  if (employment === "ACTIVE") return "AVAILABLE";
  return "UNKNOWN";
}

export function personnelSummary(state: WorkforceState, employees: EmployeeRecord[]) {
  const visible = employees.filter((employee) => !employee.archived);
  const statuses = visible.map((employee) => operationalStatus(state, employee));
  const verified = visible.some((employee) => normalizeEmploymentStatus(employee.employmentStatus));
  return {
    registered: visible.length,
    available: verified ? statuses.filter((status) => status === "AVAILABLE").length : null,
    onDuty: statuses.filter((status) => status === "ON_DUTY").length,
    availabilityVerified: verified,
  };
}

export function nextPersonnelCode(employees: EmployeeRecord[]): string {
  const max = employees.reduce((current, employee) => {
    const match = /^P-(\d+)$/.exec(employee.personnelCode ?? "");
    return match ? Math.max(current, Number(match[1])) : current;
  }, 0);
  return `P-${String(max + 1).padStart(3, "0")}`;
}

export function maskNationalId(present: boolean): string {
  return present ? "•••••••••" : "לא הוזן";
}
