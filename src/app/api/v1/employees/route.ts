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
  const state = getState();
  const employees = state.employees
    .filter((employee) => {
      if (user.role !== "patrol_manager") return true;
      if (!employee.homeUnitId) return true;
      return canAccessUnit(user, employee.organizationId, employee.homeUnitId);
    })
    .map((employee) => ({
      id: employee.id,
      fullName: employee.fullName,
      employeeNumber: employee.employeeNumber,
      personalPhone: employee.personalPhone,
      operationalPhone: employee.operationalPhone,
      operationalPhoneApproved: employee.operationalPhoneApproved,
      roleTitle: employee.roleTitle,
      homeUnitId: employee.homeUnitId,
      employmentStatus: employee.employmentStatus,
      startDate: employee.startDate,
      employmentScope: employee.employmentScope,
      employmentType: employee.employmentType,
      weeklyRestDay: employee.weeklyRestDay,
      userId: employee.userId,
      nationalIdPresent: employee.nationalIdPresent,
    }));
  return NextResponse.json({ employees });
}
