import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, isManagementRole } from "@/lib/workforce/rbac";
import { getState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const units = getState().units.filter((unit) => canAccessUnit(user, unit.organizationId, unit.id));
  return NextResponse.json({ units, templates: getState().templates.filter((template) => units.some((unit) => unit.id === template.unitId)) });
}
