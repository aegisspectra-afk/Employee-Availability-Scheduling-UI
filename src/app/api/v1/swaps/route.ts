import { NextResponse } from "next/server";
import { canProceed, evaluateAssignment } from "@/lib/workforce/compliance";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canEditSchedule, isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, newId, updateState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const state = getState();
  return NextResponse.json({
    swaps: state.swaps,
    assignments: user.portal === "employee"
      ? state.assignments.filter((item) => item.employeeId === user.employeeId && item.state === "published")
      : state.assignments,
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as { assignmentId?: string; toEmployeeId?: string };
  if (!user.employeeId) return NextResponse.json({ error: { message: "רק עובד יכול לבקש החלפה." } }, { status: 403 });
  updateState((state) => {
    state.swaps.push({
      id: newId(),
      organizationId: "45",
      fromAssignmentId: body.assignmentId ?? "",
      toEmployeeId: body.toEmployeeId ?? "",
      requestedBy: user.employeeId!,
      peerAccepted: false,
      status: "pending_peer",
      decidedBy: null,
    });
    audit(state, user.userId, "swap_request", body.assignmentId ?? "");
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
    });
    return NextResponse.json({ ok: true });
  }

  const fromEmployee = state.employees.find((item) => item.id === assignment?.employeeId);
  const toEmployee = state.employees.find((item) => item.id === swap.toEmployeeId);
  if (!assignment || !fromEmployee || !toEmployee) {
    return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  }
  const findings = evaluateAssignment(state, toEmployee, shift, assignment.id);
  if (!canProceed(findings)) {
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
    audit(draft, user.userId, "swap_approve", swap.id);
  });
  return NextResponse.json({ ok: true });
}
