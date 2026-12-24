import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canDecideLeave, isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, newId, updateState } from "@/lib/workforce/store";
import type { LeaveRecord } from "@/lib/workforce/types";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const state = getState();
  const rows =
    user.portal === "employee"
      ? state.leave.filter((item) => item.employeeId === user.employeeId)
      : isManagementRole(user.role)
        ? state.leave
        : [];
  return NextResponse.json({
    leave: rows.map((item) => ({
      ...item,
      employeeName: state.employees.find((employee) => employee.id === item.employeeId)?.fullName ?? "",
    })),
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as Partial<LeaveRecord>;
  const employeeId = user.portal === "employee" ? user.employeeId : body.employeeId;
  if (!employeeId) return NextResponse.json({ error: { message: "חסר עובד." } }, { status: 400 });
  if (!body.startsAt || !body.endsAt) {
    return NextResponse.json({ error: { message: "חסר טווח." } }, { status: 400 });
  }
  updateState((state) => {
    state.leave.push({
      id: newId(),
      organizationId: "45",
      employeeId,
      kind: body.kind ?? "annual",
      startsAt: body.startsAt!,
      endsAt: body.endsAt!,
      allDay: Boolean(body.allDay),
      status: "pending",
      decidedBy: null,
      decidedAt: null,
    });
    audit(state, user.userId, "leave_submit", employeeId);
  });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as { id?: string; status?: "approved" | "rejected" };
  const state = getState();
  const leave = state.leave.find((item) => item.id === body.id);
  if (!leave || !body.status) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  const employee = state.employees.find((item) => item.id === leave.employeeId);
  if (!canDecideLeave(user, leave.organizationId, employee?.homeUnitId ?? null)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  if (user.employeeId && user.employeeId === leave.employeeId) {
    return NextResponse.json({ error: { message: "אין אישור עצמי." } }, { status: 403 });
  }
  updateState((draft) => {
    const row = draft.leave.find((item) => item.id === leave.id);
    if (!row) return;
    row.status = body.status!;
    row.decidedBy = user.userId;
    row.decidedAt = new Date().toISOString();
    audit(draft, user.userId, "leave_decide", `${leave.id}:${body.status}`);
  });
  return NextResponse.json({ ok: true });
}
