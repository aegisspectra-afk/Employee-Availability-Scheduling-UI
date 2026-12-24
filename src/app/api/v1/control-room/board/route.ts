import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessOrganization } from "@/lib/workforce/rbac";
import { getState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (user.role !== "control_room" && user.role !== "vp" && user.role !== "national_ops_manager" && user.role !== "regional_ops_manager") {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const state = getState();
  const rows = state.assignments
    .filter((assignment) => assignment.state === "published")
    .map((assignment) => {
      const shift = state.shifts.find((item) => item.id === assignment.shiftId);
      const employee = state.employees.find((item) => item.id === assignment.employeeId);
      const unit = shift ? state.units.find((item) => item.id === shift.unitId) : null;
      if (!shift || !employee || !unit) return null;
      if (!canAccessOrganization(user, shift.organizationId)) return null;
      return {
        officerName: employee.fullName,
        operationalAddress: unit.operationalAddress,
        operationalPhone: employee.operationalPhoneApproved ? employee.operationalPhone : null,
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));
  return NextResponse.json({ rows });
}
