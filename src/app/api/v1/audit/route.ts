import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { isManagementRole } from "@/lib/workforce/rbac";
import { getState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  return NextResponse.json({ audit: getState().audit.slice(0, 200), laborRules: getState().laborRules });
}
