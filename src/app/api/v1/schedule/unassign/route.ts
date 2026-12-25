import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canEditSchedule } from "@/lib/workforce/rbac";
import { audit, getState, updateState } from "@/lib/workforce/store";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as { assignmentId?: string };
  const state = getState();
  const assignment = state.assignments.find((item) => item.id === body.assignmentId);
  const shift = assignment ? state.shifts.find((item) => item.id === assignment.shiftId) : null;
  if (!assignment || !shift) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  if (!canEditSchedule(user, shift.organizationId, shift.unitId)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  updateState((draft) => {
    draft.assignments = draft.assignments.filter((item) => item.id !== assignment.id);
    audit(draft, user.userId, "unassign", assignment.id);
  });
  return NextResponse.json({ ok: true });
}
