import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canEditSchedule } from "@/lib/workforce/rbac";
import { audit, getState, updateState } from "@/lib/workforce/store";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as { shiftId?: string };
  const state = getState();
  const shift = state.shifts.find((item) => item.id === body.shiftId);
  if (!shift) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  if (!canEditSchedule(user, shift.organizationId, shift.unitId)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const assigned = state.assignments.some((item) => item.shiftId === shift.id);
  if (assigned) {
    return NextResponse.json({ error: { message: "לא ניתן לבטל משמרת עם שיבוצים." } }, { status: 409 });
  }
  updateState((draft) => {
    const row = draft.shifts.find((item) => item.id === shift.id);
    if (row) row.cancelled = true;
    audit(draft, user.userId, shift.published ? "cancel_published_shift" : "delete_draft_shift", shift.id);
  });
  return NextResponse.json({ ok: true });
}
