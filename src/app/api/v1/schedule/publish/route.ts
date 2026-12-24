import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, canPublishSchedule } from "@/lib/workforce/rbac";
import { audit, getState, newId, updateState } from "@/lib/workforce/store";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as { weekStart?: string };
  if (!body.weekStart) return NextResponse.json({ error: { message: "חסר שבוע." } }, { status: 400 });
  if (!canPublishSchedule(user, "45")) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const state = getState();
  updateState((draft) => {
    const shifts = draft.shifts.filter((shift) => {
      if (shift.weekStart !== body.weekStart) return false;
      return canAccessUnit(user, shift.organizationId, shift.unitId);
    });
    for (const shift of shifts) shift.published = true;
    for (const assignment of draft.assignments) {
      if (shifts.some((shift) => shift.id === assignment.shiftId)) assignment.state = "published";
    }
    const versionNumber =
      draft.versions.filter((item) => item.weekStart === body.weekStart).length + 1;
    draft.versions.push({
      id: newId(),
      weekStart: body.weekStart!,
      versionNumber,
      publishedBy: user.userId,
      publishedAt: new Date().toISOString(),
      assignmentSnapshot: draft.assignments.filter((row) =>
        shifts.some((shift) => shift.id === row.shiftId),
      ),
    });
    audit(draft, user.userId, "publish", body.weekStart!);
  });
  return NextResponse.json({ ok: true, previousCount: state.versions.length });
}
