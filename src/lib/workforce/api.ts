import { NextResponse } from "next/server";
import { getSessionUser } from "./session";
import type { SessionUser } from "./types";

export function jsonError(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function requireApiUser(): Promise<SessionUser | NextResponse> {
  const user = await getSessionUser();
  if (!user) return jsonError(401, "UNAUTHENTICATED", "נדרשת התחברות.");
  if (user.mustChangePassword) {
    return jsonError(403, "PASSWORD_CHANGE_REQUIRED", "יש להחליף סיסמה.");
  }
  return user;
}

export function isResponse(value: SessionUser | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}
