import { NextResponse } from "next/server";
import { canProceed, evaluateAssignment } from "@/lib/workforce/compliance";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canEditSchedule, isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, newId, notifyEmployee, recordCompliance, updateState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const state = getState();
  const swaps =
    user.portal === "employee"
      ? state.swaps.filter((item) => item.requestedBy === user.employeeId || item.toEmployeeId === user.employeeId)
      : isManagementRole(user.role)
        ? state.swaps
        : [];
  const assignments =
    user.portal === "employee"
      ? state.assignments.filter((item) => item.employeeId === user.employeeId && item.state === "published")
      : state.assignments;
  return NextResponse.json({
    swaps: swaps.map((swap) => {
      const assignment = state.assignments.find((item) => item.id === swap.fromAssignmentId);
      const shift = assignment ? state.shifts.find((item) => item.id === assignment.shiftId) : null;
      return {
        ...swap,
        fromName: state.employees.find((item) => item.id === swap.requestedBy)?.fullName ?? "",
        toName: state.employees.find((item) => item.id === swap.toEmployeeId)?.fullName ?? "",
        shiftLabel: shift ? `${shift.startDate} ${shift.startTime}–${shift.endTime}` : "",
      };
    }),
    assignments: assignments.map((row) => {
      const shift = state.shifts.find((item) => item.id === row.shiftId);
      return {
        id: row.id,
        label: shift ? `${shift.startDate} ${shift.startTime}–${shift.endTime}` : row.id,
      };
    }),
    colleagues:
      user.portal === "employee"
        ? state.employees
            .filter((employee) => employee.id !== user.employeeId)
            .map((employee) => ({ id: employee.id, fullName: employee.fullName }))
        : [],
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as { assignmentId?: string; toEmployeeId?: string };
  if (!user.employeeId) return NextResponse.json({ error: { message: "רק עובד יכול לבקש החלפה." } }, { status: 403 });
  const state = getState();
  const assignment = state.assignments.find((item) => item.id === body.assignmentId && item.employeeId === user.employeeId);
  if (!assignment || !body.toEmployeeId) {
    return NextResponse.json({ error: { message: "חסר שיבוץ או עובד מחליף." } }, { status: 400 });
  }
  updateState((draft) => {
    draft.swaps.push({
      id: newId(),
      organizationId: "45",
      fromAssignmentId: assignment.id,
      toEmployeeId: body.toEmployeeId!,
      requestedBy: user.employeeId!,
      peerAccepted: false,
      status: "pending_peer",
      decidedBy: null,
    });
    audit(draft, user.userId, "swap_request", assignment.id);
    notifyEmployee(draft, body.toEmployeeId!, "בקשת החלפה", "עובד ביקש שתחליף אותו במשמרת.");
  });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as { id?: string; action?: "peer_accept" | "approve" | "reject" };
  const state = getState();
  const swap = state.swaps.find((item) => item.id === body.id);
  if (!swap || !body.action) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });

  if (body.action === "peer_accept") {
    if (user.employeeId !== swap.toEmployeeId) {
      return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
    }
    updateState((draft) => {
      const row = draft.swaps.find((item) => item.id === swap.id);
      if (!row) return;
      row.peerAccepted = true;
      row.status = "pending_manager";
      audit(draft, user.userId, "swap_peer_accept", swap.id);
    });
    return NextResponse.json({ ok: true });
  }

  const assignment = state.assignments.find((item) => item.id === swap.fromAssignmentId);
  const shift = assignment ? state.shifts.find((item) => item.id === assignment.shiftId) : null;
  if (!shift || !isManagementRole(user.role) || !canEditSchedule(user, shift.organizationId, shift.unitId)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  if (body.action === "reject") {
    updateState((draft) => {
      const row = draft.swaps.find((item) => item.id === swap.id);
      if (row) {
        row.status = "rejected";
        row.decidedBy = user.userId;
      }
      notifyEmployee(draft, swap.requestedBy, "ההחלפה נדחתה", shift.startDate);
      audit(draft, user.userId, "swap_reject", swap.id);
    });
    return NextResponse.json({ ok: true });
  }

  if (!swap.peerAccepted) {
    return NextResponse.json({ error: { message: "העובד המחליף טרם אישר." } }, { status: 409 });
  }

  const fromEmployee = state.employees.find((item) => item.id === assignment?.employeeId);
  const toEmployee = state.employees.find((item) => item.id === swap.toEmployeeId);
  if (!assignment || !fromEmployee || !toEmployee) {
    return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  }
  const findings = evaluateAssignment(state, toEmployee, shift, assignment.id);
  if (!canProceed(findings)) {
    updateState((draft) => {
      recordCompliance(draft, {
        actorUserId: user.userId,
        action: "swap",
        employeeId: toEmployee.id,
        shiftId: shift.id,
        findings,
      });
    });
    return NextResponse.json({ error: { message: "ההחלפה נחסמה על ידי מנוע החוקים.", findings } }, { status: 409 });
  }
  updateState((draft) => {
    const row = draft.assignments.find((item) => item.id === assignment.id);
    if (row) row.employeeId = toEmployee.id;
    const swapRow = draft.swaps.find((item) => item.id === swap.id);
    if (swapRow) {
      swapRow.status = "approved";
      swapRow.decidedBy = user.userId;
    }
    recordCompliance(draft, {
      actorUserId: user.userId,
      action: "swap",
      employeeId: toEmployee.id,
      shiftId: shift.id,
      findings,
    });
    audit(draft, user.userId, "swap_approve", swap.id);
    notifyEmployee(draft, fromEmployee.id, "ההחלפה אושרה", shift.startDate);
    notifyEmployee(draft, toEmployee.id, "שובצת בהחלפה", `${shift.startDate} ${shift.startTime}–${shift.endTime}`);
  });
  return NextResponse.json({ ok: true });
}
