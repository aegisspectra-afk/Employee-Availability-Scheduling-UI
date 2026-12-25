import { NextResponse } from "next/server";
import { leaveBalanceStatus } from "@/lib/workforce/compliance";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, canDecideLeave, isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, newId, notifyEmployee, updateState } from "@/lib/workforce/store";
import type { LeaveRecord } from "@/lib/workforce/types";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const state = getState();
  const rows =
    user.portal === "employee"
      ? state.leave.filter((item) => item.employeeId === user.employeeId)
      : isManagementRole(user.role)
        ? state.leave.filter((item) => {
            const employee = state.employees.find((row) => row.id === item.employeeId);
            if (user.role !== "patrol_manager") return true;
            if (!employee?.homeUnitId) return true;
            return canAccessUnit(user, item.organizationId, employee.homeUnitId);
          })
        : [];
  const employees = isManagementRole(user.role)
    ? state.employees.filter((employee) => {
        if (user.role !== "patrol_manager") return true;
        if (!employee.homeUnitId) return true;
        return canAccessUnit(user, employee.organizationId, employee.homeUnitId);
      })
    : user.employeeId
      ? state.employees.filter((employee) => employee.id === user.employeeId)
      : [];
  return NextResponse.json({
    leave: rows.map((item) => ({
      ...item,
      employeeName: state.employees.find((employee) => employee.id === item.employeeId)?.fullName ?? "",
      homeUnitId: state.employees.find((employee) => employee.id === item.employeeId)?.homeUnitId ?? null,
      decidedBy: item.decidedBy
        ? state.accounts.find((account) => account.userId === item.decidedBy)?.displayName ?? "מנהל"
        : null,
    })),
    balances: employees.map((employee) => ({
      employeeId: employee.id,
      fullName: employee.fullName,
      ...leaveBalanceStatus(employee),
    })),
    units: state.units
      .filter((unit) => (isManagementRole(user.role) ? canAccessUnit(user, unit.organizationId, unit.id) : false))
      .map((unit) => ({ id: unit.id, nameHe: unit.nameHe })),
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
  if (body.endsAt <= body.startsAt) {
    return NextResponse.json({ error: { message: "טווח ההיעדרות אינו תקין." } }, { status: 400 });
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
    notifyEmployee(
      draft,
      leave.employeeId,
      body.status === "approved" ? "החופשה אושרה" : "החופשה נדחתה",
      `${leave.startsAt} → ${leave.endsAt}`,
    );
  });
  return NextResponse.json({ ok: true });
}
