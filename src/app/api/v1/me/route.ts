import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { getState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const employee = user.employeeId
    ? getState().employees.find((item) => item.id === user.employeeId) ?? null
    : null;
  return NextResponse.json({
    user,
    employee: employee
      ? {
          id: employee.id,
          fullName: employee.fullName,
          personalPhone: employee.personalPhone,
          homeUnitId: employee.homeUnitId,
        }
      : null,
  });
}
