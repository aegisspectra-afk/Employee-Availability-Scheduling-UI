import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { isManagementRole } from "@/lib/workforce/rbac";
import { getState } from "@/lib/workforce/store";
import { durationHours } from "@/lib/workforce/time";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const state = getState();
  const hoursByEmployee = state.employees.map((employee) => {
    const planned = state.assignments
      .filter((row) => row.employeeId === employee.id)
      .map((row) => state.shifts.find((shift) => shift.id === row.shiftId))
      .filter(Boolean)
      .reduce((sum, shift) => sum + durationHours(shift!.startDate, shift!.startTime, shift!.endTime), 0);
    const overtime = state.attendance
      .filter((row) => row.employeeId === employee.id)
      .reduce((sum, row) => sum + row.overtimeMinutes, 0);
    return { employeeId: employee.id, fullName: employee.fullName, plannedHours: planned, overtimeMinutes: overtime };
  });
  return NextResponse.json({
    hoursByEmployee,
    leaveUsed: state.leave.filter((item) => item.status === "approved").length,
    shortages: state.shifts.filter((shift) => {
      if (shift.cancelled) return false;
      return state.assignments.filter((row) => row.shiftId === shift.id).length < shift.requiredHeadcount;
    }).length,
    attendanceRows: state.attendance.length,
  });
}
