import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, canEditSchedule, isManagementRole } from "@/lib/workforce/rbac";
import { generateWeek, getState, updateState } from "@/lib/workforce/store";

export async function GET(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const weekStart = new URL(request.url).searchParams.get("weekStart");
  if (!weekStart) return NextResponse.json({ error: { message: "חסר שבוע." } }, { status: 400 });
  updateState((state) => generateWeek(state, weekStart));
  const state = getState();
  const units = state.units.filter((unit) =>
    user.portal === "employee"
      ? true
      : isManagementRole(user.role)
        ? canAccessUnit(user, unit.organizationId, unit.id)
        : false,
  );
  const unitIds = new Set(units.map((unit) => unit.id));
  let shifts = state.shifts.filter((shift) => shift.weekStart === weekStart && unitIds.has(shift.unitId));
  let assignments = state.assignments.filter((row) => shifts.some((shift) => shift.id === row.shiftId));
  if (user.portal === "employee") {
    assignments = assignments.filter((row) => row.employeeId === user.employeeId && row.state === "published");
    shifts = shifts.filter((shift) => assignments.some((row) => row.shiftId === shift.id) && shift.published);
  }
  return NextResponse.json({
    weekStart,
    units,
    shifts,
    assignments,
    employees: isManagementRole(user.role)
      ? state.employees.map((employee) => ({ id: employee.id, fullName: employee.fullName, homeUnitId: employee.homeUnitId }))
      : [],
    canEdit: isManagementRole(user.role),
    versions: state.versions.filter((item) => item.weekStart === weekStart),
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const body = (await request.json()) as { weekStart?: string };
  if (!body.weekStart) return NextResponse.json({ error: { message: "חסר שבוע." } }, { status: 400 });
  const unit = getState().units[0];
  if (unit && !canEditSchedule(user, unit.organizationId, user.role === "patrol_manager" ? user.unitIds[0] ?? "" : unit.id) && user.role === "patrol_manager" && user.unitIds.length === 0) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  updateState((state) => generateWeek(state, body.weekStart!));
  return NextResponse.json({ ok: true });
}
