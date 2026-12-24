import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, newId, updateState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const state = getState();
  const rows =
    user.portal === "employee"
      ? state.availability.filter((item) => item.employeeId === user.employeeId)
      : isManagementRole(user.role)
        ? state.availability
        : [];
  return NextResponse.json({
    availability: rows.map((item) => ({
      ...item,
      employeeName: state.employees.find((employee) => employee.id === item.employeeId)?.fullName ?? "",
    })),
    submittedEmployeeIds: [...new Set(state.availability.map((item) => item.employeeId))],
    employees: isManagementRole(user.role)
      ? state.employees.map((employee) => ({ id: employee.id, fullName: employee.fullName }))
      : [],
  });
}

export async function PUT(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!user.employeeId) return NextResponse.json({ error: { message: "אין כרטיס עובד." } }, { status: 403 });
  const body = (await request.json()) as {
    windows?: Array<{ workDate: string; startTime: string; endTime: string; status: "available" | "preferred" | "unavailable"; note?: string }>;
  };
  updateState((state) => {
    state.availability = state.availability.filter((item) => item.employeeId !== user.employeeId);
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
