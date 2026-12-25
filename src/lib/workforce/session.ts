import { cookies } from "next/headers";
import { portalForRole } from "./rbac";
import { readSignedSession, signSession } from "./crypto";
import { getState } from "./store";
import type { SessionUser } from "./types";

export const SESSION_COOKIE = "g1_session";

export function encodeSession(userId: string): string {
  return signSession(JSON.stringify({ userId, issuedAt: Date.now() }));
}

export function sessionUserFromToken(token: string | undefined): SessionUser | null {
  const payload = readSignedSession(token);
  if (!payload) return null;
  try {
    const parsed = JSON.parse(payload) as { userId: string; issuedAt: number };
    if (Date.now() - parsed.issuedAt > 12 * 60 * 60 * 1000) return null;
    const account = getState().accounts.find((item) => item.userId === parsed.userId);
    if (!account) return null;
    if (account.lockedUntil && account.lockedUntil > new Date().toISOString()) return null;
    return {
      userId: account.userId,
      displayName: account.displayName,
      role: account.role,
      organizationIds: account.organizationIds,
      unitIds: account.unitIds,
      employeeId: account.employeeId,
      portal: portalForRole(account.role),
      mustChangePassword: account.mustChangePassword,
      capabilities: account.capabilities,
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  return sessionUserFromToken(jar.get(SESSION_COOKIE)?.value);
}

export function requireUser(user: SessionUser | null): SessionUser {
  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }
  return user;
}
