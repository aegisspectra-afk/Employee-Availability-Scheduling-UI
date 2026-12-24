import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, updateState } from "@/lib/workforce/store";

export async function GET(_: Request, context: { params: Promise<{ employeeId: string }> }) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const { employeeId } = await context.params;
  const employee = getState().employees.find((item) => item.id === employeeId);
  if (!employee) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  if (!isManagementRole(user.role) && user.employeeId !== employeeId) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  return NextResponse.json({
    employee: {
      ...employee,
      nationalId: undefined,
    },
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ employeeId: string }> }) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const { employeeId } = await context.params;
  const body = (await request.json()) as Record<string, string | boolean | null>;
  let found = false;
  updateState((state) => {
    const employee = state.employees.find((item) => item.id === employeeId);
    if (!employee) return;
    found = true;
    const fields = [
      "employeeNumber",
      "personalPhone",
      "operationalPhone",
      "roleTitle",
      "homeUnitId",
      "employmentStatus",
      "startDate",
      "employmentScope",
      "employmentType",
    ] as const;
    if ("weeklyRestDay" in body) {
      const value = body.weeklyRestDay;
      employee.weeklyRestDay = value === "" || value === null ? null : Number(value);
    }
    for (const field of fields) {
      if (field in body) {
        (employee[field] as string | null) = (body[field] as string | null) ?? null;
      }
    }
    if ("operationalPhoneApproved" in body) {
      employee.operationalPhoneApproved = Boolean(body.operationalPhoneApproved);
    }
    employee.updatedAt = new Date().toISOString();
    audit(state, user.userId, "employee_update", employeeId);
  });
  if (!found) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  return NextResponse.json({ ok: true });
}
