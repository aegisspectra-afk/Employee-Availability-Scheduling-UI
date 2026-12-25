import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, newId, updateState } from "@/lib/workforce/store";
import { nextPersonnelCode, normalizeEmploymentStatus, operationalStatus, personnelSummary } from "@/lib/workforce/personnel";
import type { EmployeeRecord } from "@/lib/workforce/types";

function scopedEmployees(user: { role: string; organizationIds: string[]; unitIds: string[] }, employees: EmployeeRecord[]) {
  return employees.filter((employee) => {
    if (user.role !== "patrol_manager") return true;
    if (!employee.homeUnitId) return true;
    return canAccessUnit(user as never, employee.organizationId, employee.homeUnitId);
  });
}

export async function GET(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const includeArchived = new URL(request.url).searchParams.get("archived") === "1";
  const state = getState();
  const scoped = scopedEmployees(user, state.employees);
  const employees = scoped
    .filter((employee) => includeArchived || !employee.archived)
    .map((employee) => ({
      id: employee.id,
      personnelCode: employee.personnelCode,
      fullName: employee.fullName,
      employeeNumber: employee.employeeNumber,
      personalPhone: employee.personalPhone,
      roleTitle: employee.roleTitle,
      homeUnitId: employee.homeUnitId,
      employmentStatus: normalizeEmploymentStatus(employee.employmentStatus),
      startDate: employee.startDate,
      archived: employee.archived,
      operationalStatus: operationalStatus(state, employee),
      unitName: state.units.find((unit) => unit.id === employee.homeUnitId)?.nameHe ?? null,
    }));
  return NextResponse.json({
    employees,
    units: state.units
      .filter((unit) => canAccessUnit(user, unit.organizationId, unit.id))
      .map((unit) => ({ id: unit.id, nameHe: unit.nameHe })),
    summary: personnelSummary(state, scoped),
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const body = (await request.json()) as { fullName?: string };
  const fullName = body.fullName?.trim() ?? "";
  if (!fullName) return NextResponse.json({ error: { message: "חסר שם." } }, { status: 400 });
  let createdId = "";
  updateState((state) => {
    const now = new Date().toISOString();
    const employee: EmployeeRecord = {
      id: newId(),
      organizationId: "45",
      fullName,
      employeeNumber: null,
      personalPhone: null,
      operationalPhone: null,
      operationalPhoneApproved: false,
      nationalIdPresent: false,
      roleTitle: null,
      homeUnitId: null,
      employmentStatus: null,
      startDate: null,
      employmentScope: null,
      employmentType: null,
      weeklyRestDay: null,
      userId: null,
      personnelCode: nextPersonnelCode(state.employees),
      homeAddress: null,
      emergencyContact: null,
      directManagerId: null,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    createdId = employee.id;
    state.employees.push(employee);
    audit(state, user.userId, "employee_create", employee.id);
  });
  return NextResponse.json({ ok: true, id: createdId });
}
