import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, updateState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const state = getState();
  return NextResponse.json({ laborRules: state.laborRules, versions: state.laborRuleVersions });
}

export async function PATCH(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (user.role !== "vp" && user.role !== "national_ops_manager") {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  if (!user.capabilities.includes("capability.admin")) {
    return NextResponse.json({ error: { message: "נדרשת הרשאת ניהול." } }, { status: 403 });
  }
  const body = (await request.json()) as Partial<{
    weeklyHours: number;
    dailyHoursMax: number;
    minRestHours: number;
    weeklyRestHours: number;
    patrolShiftHours: number;
    handoverMinutes: number;
    weeklyOvertimeCap: number;
  }>;
  updateState((state) => {
    const next = {
      weeklyHours: body.weeklyHours ?? state.laborRules.weeklyHours,
      dailyHoursMax: body.dailyHoursMax ?? state.laborRules.dailyHoursMax,
      minRestHours: body.minRestHours ?? state.laborRules.minRestHours,
      weeklyRestHours: body.weeklyRestHours ?? state.laborRules.weeklyRestHours,
      patrolShiftHours: body.patrolShiftHours ?? state.laborRules.patrolShiftHours,
      handoverMinutes: body.handoverMinutes ?? state.laborRules.handoverMinutes,
      weeklyOvertimeCap: body.weeklyOvertimeCap ?? state.laborRules.weeklyOvertimeCap,
    };
    const version = `il-${new Date().toISOString().slice(0, 10)}-${state.laborRuleVersions.length + 1}`;
    state.laborRules = { version, ...next };
    state.laborRuleVersions.push({
      version,
      effectiveFrom: new Date().toISOString().slice(0, 10),
      approvedBy: user.userId,
      ...next,
    });
    audit(state, user.userId, "labor_rules", version);
  });
  return NextResponse.json({ ok: true, laborRules: getState().laborRules });
}
