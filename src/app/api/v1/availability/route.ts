import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, newId, updateState } from "@/lib/workforce/store";

function scopedEmployees(user: { role: string; organizationIds: string[]; unitIds: string[] }) {
  const state = getState();
  return state.employees.filter((employee) => {
    if (user.role !== "patrol_manager") return true;
    if (!employee.homeUnitId) return true;
    return canAccessUnit(user as never, employee.organizationId, employee.homeUnitId);
  });
}

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const state = getState();
  const employees = isManagementRole(user.role) ? scopedEmployees(user) : [];
  const employeeIds = new Set(employees.map((item) => item.id));
  const rows =
    user.portal === "employee"
      ? state.availability.filter((item) => item.employeeId === user.employeeId)
      : isManagementRole(user.role)
        ? state.availability.filter((item) => employeeIds.has(item.employeeId))
        : [];
  return NextResponse.json({
    availability: rows.map((item) => ({
      ...item,
      employeeName: state.employees.find((employee) => employee.id === item.employeeId)?.fullName ?? "",
    })),
    submittedEmployeeIds: [...new Set(rows.map((item) => item.employeeId))],
    employees: employees.map((employee) => ({ id: employee.id, fullName: employee.fullName })),
    approvedLeave: isManagementRole(user.role)
      ? state.leave
          .filter((item) => item.status === "approved" && employeeIds.has(item.employeeId))
          .map((item) => ({
            id: item.id,
            employeeName: state.employees.find((employee) => employee.id === item.employeeId)?.fullName ?? "",
            startsAt: item.startsAt,
            endsAt: item.endsAt,
            kind: item.kind,
          }))
      : [],
  });
}

export async function PUT(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!user.employeeId) return NextResponse.json({ error: { message: "אין כרטיס עובד." } }, { status: 403 });
  const body = (await request.json()) as {
    windows?: Array<{
      workDate: string;
      startTime: string;
      endTime: string;
      status: "available" | "preferred" | "unavailable";
      note?: string;
    }>;
  };
  updateState((state) => {
    state.availability = state.availability.filter(
      (item) => item.employeeId !== user.employeeId || item.status === "approved_constraint",
    );
    for (const window of body.windows ?? []) {
      state.availability.push({
        id: newId(),
        employeeId: user.employeeId!,
        workDate: window.workDate,
        startTime: window.startTime,
        endTime: window.endTime,
        status: window.status,
        note: window.note ?? null,
      });
    }
    audit(state, user.userId, "availability_submit", user.employeeId!);
  });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const body = (await request.json()) as {
    employeeId?: string;
    workDate?: string;
    startTime?: string;
    endTime?: string;
    note?: string;
  };
  if (!body.employeeId || !body.workDate || !body.startTime || !body.endTime) {
    return NextResponse.json({ error: { message: "חסרים נתונים." } }, { status: 400 });
  }
  updateState((state) => {
    state.availability.push({
      id: newId(),
      employeeId: body.employeeId!,
      workDate: body.workDate!,
      startTime: body.startTime!,
      endTime: body.endTime!,
      status: "approved_constraint",
      note: body.note ?? null,
    });
    audit(state, user.userId, "availability_constraint", body.employeeId!);
  });
  return NextResponse.json({ ok: true });
}
