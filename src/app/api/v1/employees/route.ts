import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessUnit, isManagementRole } from "@/lib/workforce/rbac";
import { audit, getState, newId, updateState } from "@/lib/workforce/store";
import { nextPersonnelCode, normalizeEmploymentStatus, operationalStatus, personnelSummary } from "@/lib/workforce/personnel";
import { isValidIsraeliNationalId, normalizeNationalId } from "@/lib/workforce/israeli-id";
import {
  AUTHORIZED_VEHICLES,
  PATROL_BODY,
  QUALIFICATIONS,
  missingRequiredFields,
} from "@/lib/workforce/personnel-form";
import type { EmployeeRecord } from "@/lib/workforce/types";

function scopedEmployees(user: { role: string; organizationIds: string[]; unitIds: string[] }, employees: EmployeeRecord[]) {
  return employees.filter((employee) => {
    if (user.role !== "patrol_manager") return true;
    if (!employee.homeUnitId) return true;
    return canAccessUnit(user as never, employee.organizationId, employee.homeUnitId);
  });
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberOrNull(value: unknown): number | null {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function picked(value: unknown, allowed: readonly string[]): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && allowed.includes(item));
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
      unitName: employee.primaryUnit ?? state.units.find((unit) => unit.id === employee.homeUnitId)?.nameHe ?? null,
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
  const body = (await request.json()) as Record<string, unknown>;
  const fullName = text(body.fullName);
  const phone = text(body.personalPhone);
  const startDate = text(body.startDate) || null;
  const missing = missingRequiredFields({ fullName, phone, startDate });
  if (missing.length > 0) {
    return NextResponse.json(
      { error: { message: `חסרים שדות חיוניים: ${missing.join(", ")}` } },
      { status: 400 },
    );
  }
  const nationalId = text(body.nationalId) ? normalizeNationalId(text(body.nationalId)) : "";
  if (nationalId && !isValidIsraeliNationalId(nationalId)) {
    return NextResponse.json({ error: { message: "מספר תעודת הזהות אינו תקין." } }, { status: 400 });
  }
  const email = text(body.email);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: { message: "כתובת הדוא״ל אינה תקינה." } }, { status: 400 });
  }

  let createdId = "";
  updateState((state) => {
    const now = new Date().toISOString();
    const managementRole = Boolean(body.managementRole);
    const dispatcher = Boolean(body.dispatcher);
    const roleTitle = [managementRole ? "תפקיד ניהולי" : "", dispatcher ? "מוקדן" : ""].filter(Boolean).join(" · ") || null;
    const active = body.active !== false;
    const employee: EmployeeRecord = {
      id: newId(),
      organizationId: "45",
      fullName,
      employeeNumber: null,
      personalPhone: phone,
      operationalPhone: null,
      operationalPhoneApproved: false,
      nationalIdPresent: Boolean(nationalId),
      nationalId: nationalId || null,
      email: email || null,
      roleTitle,
      homeUnitId: null,
      employmentStatus: active ? "ACTIVE" : "INACTIVE",
      startDate,
      birthDate: text(body.birthDate) || null,
      employmentScope: null,
      employmentType: null,
      weeklyRestDay: null,
      userId: null,
      personnelCode: nextPersonnelCode(state.employees),
      homeAddress: text(body.homeAddress) || null,
      emergencyContact: null,
      directManagerId: null,
      archived: false,
      createdAt: now,
      updatedAt: now,
      managementRole,
      dispatcher,
      primaryUnit: text(body.primaryUnit) === PATROL_BODY ? PATROL_BODY : null,
      additionalUnits: picked(body.additionalUnits, [PATROL_BODY]),
      qualifications: picked(body.qualifications, QUALIFICATIONS),
      authorizedVehicles: picked(body.authorizedVehicles, AUTHORIZED_VEHICLES),
      seniorityYears: numberOrNull(body.seniorityYears),
      minShifts: numberOrNull(body.minShifts),
      minWeekendShifts: numberOrNull(body.minWeekendShifts),
      targetShifts: numberOrNull(body.targetShifts),
      maxShifts: numberOrNull(body.maxShifts),
      maxHours: numberOrNull(body.maxHours),
      blockedWeekdays: Array.isArray(body.blockedWeekdays)
        ? body.blockedWeekdays.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6)
        : [],
      canWorkNights: Boolean(body.canWorkNights),
      canWorkWeekends: Boolean(body.canWorkWeekends),
      sabbathObserver: Boolean(body.sabbathObserver),
      laborLawExempt: Boolean(body.laborLawExempt),
      managerNotes: text(body.managerNotes) || null,
    };
    createdId = employee.id;
    state.employees.push(employee);
    audit(state, user.userId, "employee_create", employee.id);
  });
  return NextResponse.json({ ok: true, id: createdId });
}
