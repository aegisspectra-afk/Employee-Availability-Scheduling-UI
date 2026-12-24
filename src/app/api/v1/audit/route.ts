import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { getState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (user.role !== "vp" && user.role !== "national_ops_manager") {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  return NextResponse.json({ audit: getState().audit.slice(0, 200), laborRules: getState().laborRules });
}
