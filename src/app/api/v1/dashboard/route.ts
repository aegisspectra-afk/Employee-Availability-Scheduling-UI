import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, isManagementRole } from "@/lib/workforce/rbac";
import { getState } from "@/lib/workforce/store";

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
  const shortages = shifts.filter((shift) => {
    const count = assignments.filter((row) => row.shiftId === shift.id).length;
    return count < shift.requiredHeadcount;
  }).length;
  return NextResponse.json({
    activeEmployees: state.employees.filter((item) => item.employmentStatus === "active").length,
    namedEmployees: state.employees.length,
    units: units.length,
    shifts: shifts.length,
    assignments: assignments.length,
    shortages,
    pendingLeave: state.leave.filter((item) => item.status === "pending").length,
    pendingSwaps: state.swaps.filter((item) => item.status !== "approved" && item.status !== "rejected").length,
    publishedVersions: state.versions.length,
  });
}
