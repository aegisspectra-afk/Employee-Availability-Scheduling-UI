import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canEditSchedule } from "@/lib/workforce/rbac";
import { applyDayStructure, audit, updateState } from "@/lib/workforce/store";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as {
    unitId?: string;
    date?: string;
    structure?: "three-eight" | "two-twelve";
  };
  if (!body.unitId || !body.date || !body.structure) {
    return NextResponse.json({ error: { message: "חסרים נתונים." } }, { status: 400 });
  }
  if (!canEditSchedule(user, "45", body.unitId)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  let error: string | null = null;
  updateState((state) => {
    error = applyDayStructure(state, body.unitId!, body.date!, body.structure!);
    if (!error) audit(state, user.userId, "day_structure", `${body.unitId}@${body.date}:${body.structure}`);
  });
  if (error) return NextResponse.json({ error: { message: error } }, { status: 409 });
  return NextResponse.json({ ok: true });
}
