import { NextResponse } from "next/server";
import { canProceed, evaluateAssignment } from "@/lib/workforce/compliance";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, newId, recordCompliance, updateState } from "@/lib/workforce/store";
import { durationHours, localDateTimeToMinutes, shiftInterval } from "@/lib/workforce/time";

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
  const published =
    user.portal === "employee" && user.employeeId
      ? state.assignments
          .filter((item) => item.employeeId === user.employeeId && item.state === "published")
          .map((item) => {
            const shift = state.shifts.find((row) => row.id === item.shiftId);
            return shift
              ? { shiftId: shift.id, label: `${shift.startDate} ${shift.startTime}–${shift.endTime}` }
              : null;
          })
          .filter(Boolean)
      : [];
  return NextResponse.json({
    attendance: rows.map((row) => {
      const shift = state.shifts.find((item) => item.id === row.shiftId);
      const employee = state.employees.find((item) => item.id === row.employeeId);
      return {
        ...row,
        employeeName: employee?.fullName ?? "",
        planned: shift ? `${shift.startDate} ${shift.startTime}–${shift.endTime}` : "",
        plannedHours: shift ? durationHours(shift.startDate, shift.startTime, shift.endTime) : 0,
      };
    }),
    publishedShifts: published,
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as {
    shiftId?: string;
    actualStart?: string;
    actualEnd?: string;
    absent?: boolean;
  };
  const employeeId = user.employeeId;
  if (!employeeId || !body.shiftId) {
    return NextResponse.json({ error: { message: "חסרים נתונים." } }, { status: 400 });
  }
  const state = getState();
  const assignment = state.assignments.find(
    (item) => item.shiftId === body.shiftId && item.employeeId === employeeId && item.state === "published",
  );
  const shift = state.shifts.find((item) => item.id === body.shiftId);
  const employee = state.employees.find((item) => item.id === employeeId);
  if (!assignment || !shift || !employee) {
    return NextResponse.json({ error: { message: "ניתן לדווח רק על משמרת שפורסמה ושובצה אליך." } }, { status: 403 });
  }
  const findings = evaluateAssignment(state, employee, shift, assignment.id);
  if (!canProceed(findings) && !body.absent) {
    return NextResponse.json({ error: { message: "דיווח הנוכחות נחסם.", findings } }, { status: 409 });
  }

  let lateMinutes = 0;
  let overtimeMinutes = 0;
  if (body.actualStart) {
    const actual = localDateTimeToMinutes(body.actualStart);
    const planned = shiftInterval(shift.startDate, shift.startTime, shift.endTime);
    if (actual !== null) lateMinutes = Math.max(0, actual - planned.start);
    if (body.actualEnd) {
      const end = localDateTimeToMinutes(body.actualEnd);
      if (actual !== null && end !== null) {
        overtimeMinutes = Math.max(0, end - actual - (planned.end - planned.start));
      }
    }
  }

  updateState((draft) => {
    const existing = draft.attendance.find((item) => item.employeeId === employeeId && item.shiftId === shift.id);
    if (existing) {
      existing.actualStart = body.actualStart ?? existing.actualStart;
      existing.actualEnd = body.actualEnd ?? existing.actualEnd;
      existing.lateMinutes = lateMinutes;
      existing.overtimeMinutes = overtimeMinutes;
      existing.absent = Boolean(body.absent);
    } else {
      draft.attendance.push({
        id: newId(),
        employeeId,
        shiftId: shift.id,
        actualStart: body.actualStart ?? null,
        actualEnd: body.actualEnd ?? null,
        lateMinutes,
        overtimeMinutes,
        absent: Boolean(body.absent),
      });
    }
    recordCompliance(draft, {
      actorUserId: user.userId,
      action: "attendance",
      employeeId,
      shiftId: shift.id,
      findings,
    });
    audit(draft, user.userId, "attendance", shift.id);
  });
  return NextResponse.json({ ok: true, lateMinutes, overtimeMinutes });
}
