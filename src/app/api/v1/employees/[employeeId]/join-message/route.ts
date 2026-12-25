import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, notifyEmployee, updateState } from "@/lib/workforce/store";

export async function POST(_: Request, context: { params: Promise<{ employeeId: string }> }) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const { employeeId } = await context.params;
  const state = getState();
  const employee = state.employees.find((item) => item.id === employeeId);
  if (!employee) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  const account = state.accounts.find((item) => item.employeeId === employee.id);
  if (!account) {
    return NextResponse.json(
      { error: { message: "לעובד אין חשבון כניסה, ולכן לא נשלחה הודעת הצטרפות." } },
      { status: 409 },
    );
  }
  updateState((draft) => {
    notifyEmployee(draft, employee.id, "הודעת הצטרפות", "נשלחה אליך הודעת הצטרפות למערכת.");
    audit(draft, user.userId, "employee_join_message", employee.id);
  });
  return NextResponse.json({ ok: true });
}
