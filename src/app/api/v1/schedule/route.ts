import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, canEditSchedule, isManagementRole } from "@/lib/workforce/rbac";
import { generateWeek, getState, updateState } from "@/lib/workforce/store";

export async function GET(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const url = new URL(request.url);
  const weekStart = url.searchParams.get("weekStart");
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
    units: units.map((unit) => ({ id: unit.id, nameHe: unit.nameHe })),
    shifts,
    assignments,
    employees: isManagementRole(user.role)
      ? state.employees
          .filter((employee) => user.role !== "patrol_manager" || !employee.homeUnitId || unitIds.has(employee.homeUnitId))
          .map((employee) => ({ id: employee.id, fullName: employee.fullName, homeUnitId: employee.homeUnitId }))
      : [],
    canEdit: isManagementRole(user.role) && units.some((unit) => canEditSchedule(user, unit.organizationId, unit.id)),
    versions: state.versions.filter((item) => item.weekStart === weekStart),
    dayStructures: state.dayStructures.filter((item) => unitIds.has(item.unitId)),
    availability: isManagementRole(user.role)
      ? state.availability.filter((row) =>
          state.employees.some(
            (employee) =>
              employee.id === row.employeeId &&
              (user.role !== "patrol_manager" || !employee.homeUnitId || unitIds.has(employee.homeUnitId)),
          ),
        )
      : [],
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
  updateState((state) => generateWeek(state, body.weekStart!));
  return NextResponse.json({ ok: true });
}
