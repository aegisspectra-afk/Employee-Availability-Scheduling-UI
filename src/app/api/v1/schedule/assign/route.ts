import { NextResponse } from "next/server";
import { canProceed, evaluateAssignment, worstStatus } from "@/lib/workforce/compliance";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canEditSchedule } from "@/lib/workforce/rbac";
import { audit, getState, newId, notifyEmployee, recordCompliance, updateState } from "@/lib/workforce/store";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as { shiftId?: string; employeeId?: string };
  const state = getState();
  const shift = state.shifts.find((item) => item.id === body.shiftId);
  const employee = state.employees.find((item) => item.id === body.employeeId);
  if (!shift || !employee) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  if (!canEditSchedule(user, shift.organizationId, shift.unitId)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const findings = evaluateAssignment(state, employee, shift);
  updateState((draft) => {
    recordCompliance(draft, {
      actorUserId: user.userId,
      action: "assign",
      employeeId: employee.id,
      shiftId: shift.id,
      findings,
    });
  });
  if (!canProceed(findings)) {
    return NextResponse.json({ error: { message: findings.find((item) => item.status === "BLOCK")?.message ?? "נחסם." }, findings }, { status: 409 });
  }
  updateState((draft) => {
    draft.assignments.push({
      id: newId(),
      shiftId: shift.id,
      employeeId: employee.id,
      state: shift.published ? "published" : "draft",
    });
    audit(draft, user.userId, "assign", `${employee.id} -> ${shift.id}`);
    if (shift.published) {
      notifyEmployee(draft, employee.id, "שובצת למשמרת", `${shift.startDate} ${shift.startTime}–${shift.endTime}`);
    }
  });
  return NextResponse.json({ ok: true, findings, status: worstStatus(findings) });
}
