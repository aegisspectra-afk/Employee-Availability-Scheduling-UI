import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { audit, getState, updateState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const employee = user.employeeId
    ? getState().employees.find((item) => item.id === user.employeeId) ?? null
    : null;
  return NextResponse.json({
    user,
    employee: employee
      ? {
          id: employee.id,
          fullName: employee.fullName,
          personalPhone: employee.personalPhone,
          homeUnitId: employee.homeUnitId,
        }
      : null,
  });
}

export async function PATCH(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!user.employeeId) return NextResponse.json({ error: { message: "אין כרטיס עובד." } }, { status: 403 });
  const body = (await request.json()) as { personalPhone?: string | null };
  updateState((state) => {
    const employee = state.employees.find((item) => item.id === user.employeeId);
    if (!employee) return;
    if ("personalPhone" in body) employee.personalPhone = body.personalPhone ?? null;
    employee.updatedAt = new Date().toISOString();
    audit(state, user.userId, "profile_update", employee.id);
  });
  return NextResponse.json({ ok: true });
}
