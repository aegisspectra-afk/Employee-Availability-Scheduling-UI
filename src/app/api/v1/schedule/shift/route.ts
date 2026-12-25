import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canEditSchedule } from "@/lib/workforce/rbac";
import { addCalendarDays, weekdayOfDate } from "@/lib/roster/time";
import { audit, generateWeek, getState, newId, updateState } from "@/lib/workforce/store";
import type { ShiftType } from "@/lib/types";

const SHIFT_TYPES = new Set<ShiftType>(["morning", "afternoon", "night"]);

function clock(value: string | undefined): value is string {
  return typeof value === "string" && /^\d{2}:\d{2}$/.test(value);
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as {
    action?: "update" | "create" | "headcount" | "reset" | "apply-templates";
    shiftId?: string;
    unitId?: string;
    startDate?: string;
    weekStart?: string;
    shiftType?: ShiftType;
    startTime?: string;
    endTime?: string;
    requiredHeadcount?: number;
  };

  if (body.action === "update") {
    if (!body.shiftId || !body.shiftType || !SHIFT_TYPES.has(body.shiftType) || !clock(body.startTime) || !clock(body.endTime)) {
      return NextResponse.json({ error: { message: "חסרים נתוני משמרת." } }, { status: 400 });
    }
    const state = getState();
    const shift = state.shifts.find((item) => item.id === body.shiftId);
    if (!shift) return NextResponse.json({ error: { message: "המשמרת לא נמצאה." } }, { status: 404 });
    if (!canEditSchedule(user, shift.organizationId, shift.unitId)) {
      return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
    }
    updateState((draft) => {
      const row = draft.shifts.find((item) => item.id === shift.id);
      if (!row) return;
      row.shiftType = body.shiftType!;
      row.startTime = body.startTime!;
      row.endTime = body.endTime!;
      audit(draft, user.userId, "update_shift", shift.id);
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "headcount") {
    const count = body.requiredHeadcount;
    if (!body.shiftId || !Number.isInteger(count) || count! < 1) {
      return NextResponse.json({ error: { message: "תקן לא תקין." } }, { status: 400 });
    }
    const state = getState();
    const shift = state.shifts.find((item) => item.id === body.shiftId);
    if (!shift) return NextResponse.json({ error: { message: "המשמרת לא נמצאה." } }, { status: 404 });
    if (!canEditSchedule(user, shift.organizationId, shift.unitId)) {
      return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
    }
    const assigned = state.assignments.filter((item) => item.shiftId === shift.id).length;
    if (count! < assigned) {
      return NextResponse.json({ error: { message: "התקן נמוך ממספר המשובצים." } }, { status: 409 });
    }
    updateState((draft) => {
      const row = draft.shifts.find((item) => item.id === shift.id);
      if (row) row.requiredHeadcount = count!;
      audit(draft, user.userId, "update_headcount", shift.id);
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "create") {
    if (!body.unitId || !body.startDate || !body.shiftType || !SHIFT_TYPES.has(body.shiftType) || !clock(body.startTime) || !clock(body.endTime)) {
      return NextResponse.json({ error: { message: "חסרים נתוני משמרת." } }, { status: 400 });
    }
    if (!canEditSchedule(user, "45", body.unitId)) {
      return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
    }
    const weekStart = body.weekStart;
    if (!weekStart) return NextResponse.json({ error: { message: "חסר שבוע." } }, { status: 400 });
    updateState((draft) => {
      generateWeek(draft, weekStart);
      draft.shifts.push({
        id: `manual-${body.unitId}-${body.startDate}-${body.shiftType}-${newId()}`,
        organizationId: "45",
        unitId: body.unitId!,
        weekStart,
        startDate: body.startDate!,
        shiftType: body.shiftType!,
        startTime: body.startTime!,
        endTime: body.endTime!,
        requiredHeadcount: 1,
        cancelled: false,
        published: false,
      });
      audit(draft, user.userId, "create_shift", `${body.unitId}@${body.startDate}`);
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "apply-templates") {
    if (!body.weekStart) return NextResponse.json({ error: { message: "חסר שבוע." } }, { status: 400 });
    updateState((draft) => {
      generateWeek(draft, body.weekStart!);
      const existing = new Set(draft.shifts.map((shift) => shift.id));
      for (let day = 0; day < 7; day += 1) {
        const startDate = addCalendarDays(body.weekStart!, day);
        const weekday = weekdayOfDate(startDate);
        for (const template of draft.templates.filter((item) => item.weekday === weekday)) {
          if (!canEditSchedule(user, "45", template.unitId)) continue;
          const id = `${template.id}@${startDate}`;
          if (existing.has(id)) continue;
          draft.shifts.push({
            id,
            organizationId: "45",
            unitId: template.unitId,
            weekStart: body.weekStart!,
            startDate,
            shiftType: template.shiftType,
            startTime: template.startTime,
            endTime: template.endTime,
            requiredHeadcount: 1,
            cancelled: false,
            published: false,
          });
          existing.add(id);
        }
      }
      audit(draft, user.userId, "apply_templates", body.weekStart!);
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "reset") {
    if (!body.weekStart) return NextResponse.json({ error: { message: "חסר שבוע." } }, { status: 400 });
    const state = getState();
    const weekShifts = state.shifts.filter((shift) => shift.weekStart === body.weekStart);
    if (weekShifts.some((shift) => !canEditSchedule(user, shift.organizationId, shift.unitId))) {
      return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
    }
    if (weekShifts.some((shift) => shift.published)) {
      return NextResponse.json({ error: { message: "לא ניתן לאפס שבוע שפורסם." } }, { status: 409 });
    }
    updateState((draft) => {
      const ids = new Set(draft.shifts.filter((shift) => shift.weekStart === body.weekStart).map((shift) => shift.id));
      draft.assignments = draft.assignments.filter((row) => !ids.has(row.shiftId));
      draft.shifts = draft.shifts.filter((shift) => shift.weekStart !== body.weekStart);
      draft.dayStructures = draft.dayStructures.filter((item) => {
        const date = item.date;
        return date < body.weekStart! || date > addCalendarDays(body.weekStart!, 6);
      });
      generateWeek(draft, body.weekStart!);
      audit(draft, user.userId, "reset_week", body.weekStart!);
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: { message: "פעולה לא מוכרת." } }, { status: 400 });
}
