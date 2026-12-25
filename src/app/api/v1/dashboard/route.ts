import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, isManagementRole } from "@/lib/workforce/rbac";
import { getState } from "@/lib/workforce/store";
import { israelNow, leaveOverlapsShift, shiftContainsNow, shiftInterval } from "@/lib/workforce/time";
import { wallClockMinutes } from "@/lib/roster/time";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const state = getState();
  const units = state.units.filter((unit) => canAccessUnit(user, unit.organizationId, unit.id));
  const unitIds = new Set(units.map((unit) => unit.id));
  const shifts = state.shifts.filter((shift) => unitIds.has(shift.unitId) && !shift.cancelled);
  const assignments = state.assignments.filter((row) => shifts.some((shift) => shift.id === row.shiftId));
  const now = israelNow();
  const nowMinutes = wallClockMinutes(now.date, now.time);
  const onDuty = assignments.filter((row) => {
    const shift = shifts.find((item) => item.id === row.shiftId);
    return shift ? shiftContainsNow(shift.startDate, shift.startTime, shift.endTime) : false;
  });
  const staffedShifts = shifts.filter((shift) =>
    assignments.some((row) => row.shiftId === shift.id && (row.state === "published" || !shift.published)),
  ).length;
  const shortages = shifts.filter((shift) => {
    const count = assignments.filter((row) => row.shiftId === shift.id).length;
    return count < shift.requiredHeadcount;
  });
  const unitsWithShortage = new Set(shortages.map((shift) => shift.unitId)).size;
  const upcoming = shifts.filter((shift) => {
    const start = shiftInterval(shift.startDate, shift.startTime, shift.endTime).start;
    return start >= nowMinutes && start <= nowMinutes + 24 * 60;
  }).length;
  const onLeave = state.leave.filter((leave) => {
    if (leave.status !== "approved") return false;
    return leaveOverlapsShift(leave.startsAt, leave.endsAt, now.date, "00:00", "23:59");
  }).length;
  const exceptions = state.complianceChecks.filter((item) => item.outcome === "BLOCK" || item.outcome === "WARNING").length;
  const scopedEmployeeIds = new Set(
    state.employees
      .filter((employee) => user.role !== "patrol_manager" || !employee.homeUnitId || unitIds.has(employee.homeUnitId))
      .map((employee) => employee.id),
  );

  return NextResponse.json({
    namedEmployees: scopedEmployeeIds.size,
    activeEmployees: state.employees.filter(
      (item) =>
        scopedEmployeeIds.has(item.id) &&
        !item.archived &&
        (item.employmentStatus === "active" || item.employmentStatus === "ACTIVE"),
    ).length,
    onDuty: onDuty.length,
    staffedShifts,
    vehicles: null,
    vehiclesNote: "נתוני ניידות טרם סופקו.",
    units: units.length,
    unitsWithShortage,
    upcomingShifts: upcoming,
    onLeave,
    complianceExceptions: exceptions,
    pendingLeave: state.leave.filter((item) => item.status === "pending" && scopedEmployeeIds.has(item.employeeId)).length,
    pendingSwaps: state.swaps.filter((item) => item.status !== "approved" && item.status !== "rejected").length,
    publishedVersions: state.versions.length,
    shifts: shifts.length,
    assignments: assignments.length,
    shortages: shortages.length,
    emptySchedule: shifts.length === 0,
  });
}
