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
      ? state.attendance.filter((item) => item.employeeId === user.employeeId)
      : isManagementRole(user.role)
        ? state.attendance
        : [];
  return NextResponse.json({ attendance: rows });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as {
    shiftId?: string;
    actualStart?: string;
    actualEnd?: string;
    lateMinutes?: number;
    overtimeMinutes?: number;
  };
  const employeeId = user.employeeId;
  if (!employeeId || !body.shiftId) {
    return NextResponse.json({ error: { message: "חסרים נתונים." } }, { status: 400 });
  }
  updateState((state) => {
    state.attendance.push({
      id: newId(),
      employeeId,
      shiftId: body.shiftId!,
      actualStart: body.actualStart ?? null,
      actualEnd: body.actualEnd ?? null,
      lateMinutes: body.lateMinutes ?? 0,
      overtimeMinutes: body.overtimeMinutes ?? 0,
    });
    audit(state, user.userId, "attendance", body.shiftId!);
  });
  return NextResponse.json({ ok: true });
}
