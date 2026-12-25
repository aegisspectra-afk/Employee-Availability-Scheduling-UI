import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, updateState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const state = getState();
  const units = state.units.filter((unit) => canAccessUnit(user, unit.organizationId, unit.id));
  return NextResponse.json({
    units,
    templates: state.templates.filter((template) => units.some((unit) => unit.id === template.unitId)),
    vehicles: [],
    vehiclesNote: "רשומות ניידות ייווצרו רק אחרי שיסופקו נתונים אמיתיים.",
  });
}

export async function PATCH(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const body = (await request.json()) as { unitId?: string; operationalAddress?: string | null };
  if (!body.unitId || !canAccessUnit(user, "45", body.unitId)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  updateState((state) => {
    const unit = state.units.find((item) => item.id === body.unitId);
    if (!unit) return;
    unit.operationalAddress = body.operationalAddress?.trim() ? body.operationalAddress.trim() : null;
    audit(state, user.userId, "unit_address", unit.id);
  });
  return NextResponse.json({ ok: true });
}
