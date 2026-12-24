import { NextResponse } from "next/server";
import { hashPassword, passwordPolicyError, verifyPassword } from "@/lib/workforce/crypto";
import { getSessionUser } from "@/lib/workforce/session";
import { audit, updateState } from "@/lib/workforce/store";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: { message: "נדרשת התחברות." } }, { status: 401 });
  const body = (await request.json()) as { currentPassword?: string; nextPassword?: string };
  const policy = passwordPolicyError(body.nextPassword ?? "");
  if (policy) return NextResponse.json({ error: { message: policy } }, { status: 400 });

  let ok = false;
  updateState((state) => {
    const account = state.accounts.find((item) => item.userId === user.userId);
    if (!account || !verifyPassword(body.currentPassword ?? "", account.passwordHash)) return;
    account.passwordHash = hashPassword(body.nextPassword ?? "");
    account.mustChangePassword = false;
    audit(state, user.userId, "password_change", "password changed");
    ok = true;
  });
  if (!ok) return NextResponse.json({ error: { message: "לא ניתן להחליף סיסמה." } }, { status: 400 });
  return NextResponse.json({ ok: true });
}
