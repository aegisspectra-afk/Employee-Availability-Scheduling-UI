import { NextResponse } from "next/server";
import { hashPassword, hmacNationalId, passwordPolicyError } from "@/lib/workforce/crypto";
import { isValidIsraeliNationalId, normalizeNationalId } from "@/lib/workforce/israeli-id";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canProvision } from "@/lib/workforce/rbac";
import { audit, getState, newId, updateState } from "@/lib/workforce/store";
import type { RoleCode } from "@/lib/workforce/types";

const ROLES: RoleCode[] = [
  "vp",
  "national_ops_manager",
  "regional_ops_manager",
  "patrol_manager",
  "patrol_officer",
  "control_room",
];

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!canProvision(user)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  return NextResponse.json({
    accounts: getState().accounts.map((account) => ({
      userId: account.userId,
      displayName: account.displayName,
      role: account.role,
      employeeId: account.employeeId,
      unitIds: account.unitIds,
      mustChangePassword: account.mustChangePassword,
    })),
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!canProvision(user)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const body = (await request.json()) as {
    employeeId?: string;
    nationalId?: string;
    temporaryPassword?: string;
    role?: RoleCode;
    displayName?: string;
    unitIds?: string[];
  };
  const nationalId = normalizeNationalId(body.nationalId ?? "");
  if (!isValidIsraeliNationalId(nationalId)) {
    return NextResponse.json({ error: { message: "תעודת זהות אינה תקינה." } }, { status: 400 });
  }
  const policy = passwordPolicyError(body.temporaryPassword ?? "");
  if (policy) return NextResponse.json({ error: { message: policy } }, { status: 400 });
  if (!body.role || !ROLES.includes(body.role)) {
    return NextResponse.json({ error: { message: "חסר תפקיד." } }, { status: 400 });
  }
  const state = getState();
  const hmac = hmacNationalId("45", nationalId);
  if (state.accounts.some((account) => account.nationalIdHmac === hmac)) {
    return NextResponse.json({ error: { message: "כבר קיים חשבון לתעודה זו." } }, { status: 409 });
  }
  const employee = body.employeeId ? state.employees.find((item) => item.id === body.employeeId) : null;
  if (body.role === "patrol_officer" && !employee) {
    return NextResponse.json({ error: { message: "לסייר נדרש כרטיס עובד." } }, { status: 400 });
  }
  updateState((draft) => {
    const userId = newId();
    draft.accounts.push({
      userId,
      organizationCode: "45",
      nationalIdHmac: hmac,
      passwordHash: hashPassword(body.temporaryPassword!),
      displayName: body.displayName || employee?.fullName || body.role!,
      role: body.role!,
      organizationIds: ["45"],
      unitIds: body.unitIds ?? [],
      employeeId: employee?.id ?? null,
      mustChangePassword: true,
      failedAttempts: 0,
      lockedUntil: null,
      capabilities: [],
    });
    if (employee) {
      const row = draft.employees.find((item) => item.id === employee.id);
      if (row) {
        row.userId = userId;
        row.nationalIdPresent = true;
      }
    }
    audit(draft, user.userId, "account_provision", userId);
  });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!canProvision(user)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const body = (await request.json()) as { userId?: string; temporaryPassword?: string };
  const policy = passwordPolicyError(body.temporaryPassword ?? "");
  if (!body.userId || policy) {
    return NextResponse.json({ error: { message: policy ?? "חסר משתמש." } }, { status: 400 });
  }
  let found = false;
  updateState((state) => {
    const account = state.accounts.find((item) => item.userId === body.userId);
    if (!account) return;
    found = true;
    account.passwordHash = hashPassword(body.temporaryPassword!);
    account.mustChangePassword = true;
    account.failedAttempts = 0;
    account.lockedUntil = null;
    audit(state, user.userId, "password_reset", account.userId);
  });
  if (!found) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  return NextResponse.json({ ok: true });
}
