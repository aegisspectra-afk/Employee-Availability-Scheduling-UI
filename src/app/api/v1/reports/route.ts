import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, isManagementRole } from "@/lib/workforce/rbac";
import { getState } from "@/lib/workforce/store";
import { durationHours } from "@/lib/workforce/time";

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
  const employees = state.employees.filter(
    (employee) => user.role !== "patrol_manager" || !employee.homeUnitId || unitIds.has(employee.homeUnitId),
  );
  const hoursByEmployee = employees.map((employee) => {
    const plannedShifts = state.assignments
      .filter((row) => row.employeeId === employee.id)
      .map((row) => shifts.find((shift) => shift.id === row.shiftId))
      .filter(Boolean);
    const planned = plannedShifts.reduce(
      (sum, shift) => sum + durationHours(shift!.startDate, shift!.startTime, shift!.endTime),
      0,
    );
    const attendance = state.attendance.filter((row) => row.employeeId === employee.id);
    const actualHours = attendance.reduce((sum, row) => {
      if (!row.actualStart || !row.actualEnd || row.absent) return sum;
      const start = Date.parse(row.actualStart);
      const end = Date.parse(row.actualEnd);
      if (Number.isNaN(start) || Number.isNaN(end)) return sum;
      return sum + Math.max(0, (end - start) / 3_600_000);
    }, 0);
    return {
      employeeId: employee.id,
      fullName: employee.fullName,
      plannedHours: planned,
      actualHours,
      overtimeMinutes: attendance.reduce((sum, row) => sum + row.overtimeMinutes, 0),
      lateMinutes: attendance.reduce((sum, row) => sum + row.lateMinutes, 0),
      absences: attendance.filter((row) => row.absent).length,
      leaveApproved: state.leave.filter((item) => item.employeeId === employee.id && item.status === "approved").length,
    };
  });
  const shortages = shifts.filter(
    (shift) => state.assignments.filter((row) => row.shiftId === shift.id).length < shift.requiredHeadcount,
  ).length;
  const covered = shifts.filter(
    (shift) => state.assignments.filter((row) => row.shiftId === shift.id).length >= shift.requiredHeadcount,
  ).length;
  return NextResponse.json({
    hoursByEmployee,
    leaveUsed: state.leave.filter((item) => item.status === "approved").length,
    shortages,
    coverage: { shifts: shifts.length, covered, shortages },
    complianceExceptions: state.complianceChecks
      .filter((item) => item.outcome !== "PASS")
      .slice(0, 50)
      .map((item) => ({
        at: item.at,
        action: item.action,
        outcome: item.outcome,
        ruleVersion: item.ruleVersion,
        message: item.findings.find((finding) => finding.status !== "PASS")?.message ?? "",
      })),
    attendanceRows: state.attendance.length,
    cost: null,
    costNote: "עלויות כוח אדם יופיעו רק אחרי הגדרת נתוני שכר והרשאות.",
  });
}
