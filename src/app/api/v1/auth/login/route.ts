import { NextResponse } from "next/server";
import { hmacNationalId, verifyPassword } from "@/lib/workforce/crypto";
import { isValidIsraeliNationalId, normalizeNationalId } from "@/lib/workforce/israeli-id";
import { homePath, portalForRole } from "@/lib/workforce/rbac";
import { encodeSession, SESSION_COOKIE } from "@/lib/workforce/session";
import { audit, getState, updateState } from "@/lib/workforce/store";

const GENERIC = "פרטי ההתחברות שגויים.";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    organizationCode?: string;
    nationalId?: string;
    password?: string;
  };
  const organizationCode = (body.organizationCode ?? "").trim();
  const nationalId = normalizeNationalId(body.nationalId ?? "");
  const password = body.password ?? "";

  if (!organizationCode || !isValidIsraeliNationalId(nationalId) || !password) {
    return NextResponse.json({ error: { code: "AUTH_FAILED", message: GENERIC } }, { status: 401 });
  }

  const hmac = hmacNationalId(organizationCode, nationalId);
  const state = getState();
  const account = state.accounts.find(
    (item) => item.organizationCode === organizationCode && item.nationalIdHmac === hmac,
  );

  if (!account) {
    return NextResponse.json({ error: { code: "AUTH_FAILED", message: GENERIC } }, { status: 401 });
  }
  if (account.lockedUntil && account.lockedUntil > new Date().toISOString()) {
    return NextResponse.json({ error: { code: "AUTH_FAILED", message: GENERIC } }, { status: 401 });
  }
  if (!verifyPassword(password, account.passwordHash)) {
    updateState((draft) => {
      const row = draft.accounts.find((item) => item.userId === account.userId);
      if (!row) return;
      row.failedAttempts += 1;
      if (row.failedAttempts >= 5) {
        row.lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      }
      audit(draft, account.userId, "login_failed", "failed login");
    });
    return NextResponse.json({ error: { code: "AUTH_FAILED", message: GENERIC } }, { status: 401 });
  }

  updateState((draft) => {
    const row = draft.accounts.find((item) => item.userId === account.userId);
    if (!row) return;
    row.failedAttempts = 0;
    row.lockedUntil = null;
    audit(draft, account.userId, "login", "login success");
  });

  const user = {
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

  const response = NextResponse.json({ user, redirectTo: homePath(user) });
  response.cookies.set(SESSION_COOKIE, encodeSession(account.userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 12 * 60 * 60,
  });
  return response;
}
