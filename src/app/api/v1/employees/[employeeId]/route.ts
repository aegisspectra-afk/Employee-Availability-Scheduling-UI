import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canAccessOrganization, canAccessUnit, isManagementRole } from "@/lib/workforce/rbac";
import {
  canViewEmergencyContact,
  maskNationalId,
  normalizeEmploymentStatus,
  operationalStatus,
} from "@/lib/workforce/personnel";
import { audit, getState, updateState } from "@/lib/workforce/store";
import { durationHours } from "@/lib/workforce/time";
import { isValidIsraeliNationalId, normalizeNationalId } from "@/lib/workforce/israeli-id";
import { AUTHORIZED_VEHICLES, PATROL_BODY, QUALIFICATIONS } from "@/lib/workforce/personnel-form";

function canSeeEmployee(user: { role: string; employeeId: string | null; organizationIds: string[]; unitIds: string[] }, employee: { id: string; organizationId: string; homeUnitId: string | null }) {
  if (user.employeeId === employee.id) return true;
  if (!isManagementRole(user.role as never)) return false;
  if (!canAccessOrganization(user as never, employee.organizationId)) return false;
  if (user.role !== "patrol_manager") return true;
  if (!employee.homeUnitId) return true;
  return canAccessUnit(user as never, employee.organizationId, employee.homeUnitId);
}

export async function GET(_: Request, context: { params: Promise<{ employeeId: string }> }) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const { employeeId } = await context.params;
  const state = getState();
  const employee = state.employees.find((item) => item.id === employeeId);
  if (!employee) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  if (!canSeeEmployee(user, employee)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }

  const assignments = state.assignments
    .filter((row) => row.employeeId === employee.id)
    .map((row) => {
      const shift = state.shifts.find((item) => item.id === row.shiftId);
      return shift
        ? {
            id: row.id,
            state: row.state,
            label: `${shift.startDate} ${shift.startTime}–${shift.endTime}`,
            unitName: state.units.find((unit) => unit.id === shift.unitId)?.nameHe ?? "",
            hours: durationHours(shift.startDate, shift.startTime, shift.endTime),
            published: shift.published,
          }
        : null;
    })
    .filter(Boolean);
  const attendance = state.attendance.filter((row) => row.employeeId === employee.id);
  const activity = state.audit
    .filter((entry) => entry.detail === employee.id || entry.detail.startsWith(`${employee.id}|`))
    .slice(0, 40)
    .map((entry) => ({
      at: entry.at,
      action: entry.action,
      actor: state.accounts.find((account) => account.userId === entry.actorUserId)?.displayName ?? entry.actorUserId,
    }));

  return NextResponse.json({
    employee: {
      id: employee.id,
      personnelCode: employee.personnelCode,
      fullName: employee.fullName,
      employeeNumber: employee.employeeNumber,
      nationalId: isManagementRole(user.role) ? employee.nationalId ?? "" : maskNationalId(employee.nationalIdPresent),
      personalPhone: employee.personalPhone,
      operationalPhone: employee.operationalPhone,
      operationalPhoneApproved: employee.operationalPhoneApproved,
      homeAddress: employee.homeAddress,
      emergencyContact: canViewEmergencyContact(user) ? employee.emergencyContact : null,
      canViewEmergencyContact: canViewEmergencyContact(user),
      roleTitle: employee.roleTitle,
      homeUnitId: employee.homeUnitId,
      unitName: state.units.find((unit) => unit.id === employee.homeUnitId)?.nameHe ?? null,
      directManagerId: employee.directManagerId,
      directManagerName: state.employees.find((item) => item.id === employee.directManagerId)?.fullName ?? null,
      employmentStatus: normalizeEmploymentStatus(employee.employmentStatus),
      startDate: employee.startDate,
      employmentScope: employee.employmentScope,
      employmentType: employee.employmentType,
      weeklyRestDay: employee.weeklyRestDay,
      email: employee.email,
      birthDate: employee.birthDate,
      managementRole: Boolean(employee.managementRole),
      dispatcher: Boolean(employee.dispatcher),
      primaryUnit: employee.primaryUnit,
      additionalUnits: employee.additionalUnits ?? [],
      qualifications: employee.qualifications ?? [],
      authorizedVehicles: employee.authorizedVehicles ?? [],
      seniorityYears: employee.seniorityYears,
      minShifts: employee.minShifts,
      minWeekendShifts: employee.minWeekendShifts,
      targetShifts: employee.targetShifts,
      maxShifts: employee.maxShifts,
      maxHours: employee.maxHours,
      blockedWeekdays: employee.blockedWeekdays ?? [],
      canWorkNights: Boolean(employee.canWorkNights),
      canWorkWeekends: Boolean(employee.canWorkWeekends),
      sabbathObserver: Boolean(employee.sabbathObserver),
      laborLawExempt: Boolean(employee.laborLawExempt),
      managerNotes: employee.managerNotes,
      active: normalizeEmploymentStatus(employee.employmentStatus) === "ACTIVE",
      archived: employee.archived,
      operationalStatus: operationalStatus(state, employee),
      createdAt: employee.createdAt,
      updatedAt: employee.updatedAt,
    },
    units: state.units.map((unit) => ({ id: unit.id, nameHe: unit.nameHe })),
    managers: state.employees
      .filter((item) => item.id !== employee.id && !item.archived)
      .map((item) => ({ id: item.id, fullName: item.fullName })),
    availability: state.availability.filter((row) => row.employeeId === employee.id),
    leave: state.leave.filter((row) => row.employeeId === employee.id),
    assignments,
    attendance: {
      rows: attendance.length,
      lateMinutes: attendance.reduce((sum, row) => sum + row.lateMinutes, 0),
      overtimeMinutes: attendance.reduce((sum, row) => sum + row.overtimeMinutes, 0),
      absences: attendance.filter((row) => row.absent).length,
    },
    plannedHours: assignments.reduce((sum, row) => sum + (row?.hours ?? 0), 0),
    activity,
    canEdit: isManagementRole(user.role),
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ employeeId: string }> }) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!isManagementRole(user.role)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const { employeeId } = await context.params;
  const body = (await request.json()) as Record<string, unknown>;
  if ("nationalId" in body) {
    const raw = typeof body.nationalId === "string" ? body.nationalId.trim() : "";
    const nationalId = raw ? normalizeNationalId(raw) : "";
    if (nationalId && !isValidIsraeliNationalId(nationalId)) {
      return NextResponse.json({ error: { message: "מספר תעודת הזהות אינו תקין." } }, { status: 400 });
    }
  }
  let found = false;
  let forbidden = false;
  let invalid: string | null = null;
  updateState((state) => {
    const employee = state.employees.find((item) => item.id === employeeId);
    if (!employee) return;
    if (!canSeeEmployee(user, employee)) {
      forbidden = true;
      return;
    }
    found = true;
    const fields = [
      "fullName",
      "employeeNumber",
      "personalPhone",
      "operationalPhone",
      "homeAddress",
      "roleTitle",
      "homeUnitId",
      "directManagerId",
      "employmentStatus",
      "startDate",
      "employmentScope",
      "employmentType",
    ] as const;
    if ("weeklyRestDay" in body) {
      const value = body.weeklyRestDay;
      employee.weeklyRestDay = value === "" || value === null ? null : Number(value);
    }
    for (const field of fields) {
      if (field in body) {
        const value = body[field];
        (employee[field] as string | null) = value === "" || value === null ? null : String(value);
      }
    }
    const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
    const numberOrNull = (value: unknown) => {
      if (value === "" || value === null || value === undefined) return null;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    };
    const picked = (value: unknown, allowed: readonly string[]) =>
      Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && allowed.includes(item)) : [];
    if ("nationalId" in body) {
      const nationalId = text(body.nationalId) ? normalizeNationalId(text(body.nationalId)) : "";
      if (nationalId && !isValidIsraeliNationalId(nationalId)) {
        invalid = "מספר תעודת הזהות אינו תקין.";
        return;
      }
      employee.nationalId = nationalId || null;
      employee.nationalIdPresent = Boolean(nationalId);
    }
    if ("email" in body) employee.email = text(body.email) || null;
    if ("birthDate" in body) employee.birthDate = text(body.birthDate) || null;
    if ("managementRole" in body) employee.managementRole = Boolean(body.managementRole);
    if ("dispatcher" in body) employee.dispatcher = Boolean(body.dispatcher);
    if ("managementRole" in body || "dispatcher" in body) {
      const nextRole = [employee.managementRole ? "תפקיד ניהולי" : "", employee.dispatcher ? "מוקדן" : ""].filter(Boolean).join(" · ");
      if (nextRole) employee.roleTitle = nextRole;
    }
    if ("primaryUnit" in body) employee.primaryUnit = text(body.primaryUnit) === PATROL_BODY ? PATROL_BODY : null;
    if ("additionalUnits" in body) employee.additionalUnits = picked(body.additionalUnits, [PATROL_BODY]);
    if ("qualifications" in body) employee.qualifications = picked(body.qualifications, QUALIFICATIONS);
    if ("authorizedVehicles" in body) employee.authorizedVehicles = picked(body.authorizedVehicles, AUTHORIZED_VEHICLES);
    if ("seniorityYears" in body) employee.seniorityYears = numberOrNull(body.seniorityYears);
    if ("minShifts" in body) employee.minShifts = numberOrNull(body.minShifts);
    if ("minWeekendShifts" in body) employee.minWeekendShifts = numberOrNull(body.minWeekendShifts);
    if ("targetShifts" in body) employee.targetShifts = numberOrNull(body.targetShifts);
    if ("maxShifts" in body) employee.maxShifts = numberOrNull(body.maxShifts);
    if ("maxHours" in body) employee.maxHours = numberOrNull(body.maxHours);
    if ("blockedWeekdays" in body) {
      employee.blockedWeekdays = Array.isArray(body.blockedWeekdays)
        ? body.blockedWeekdays.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6)
        : [];
    }
    if ("canWorkNights" in body) employee.canWorkNights = Boolean(body.canWorkNights);
    if ("canWorkWeekends" in body) employee.canWorkWeekends = Boolean(body.canWorkWeekends);
    if ("sabbathObserver" in body) employee.sabbathObserver = Boolean(body.sabbathObserver);
    if ("laborLawExempt" in body) employee.laborLawExempt = Boolean(body.laborLawExempt);
    if ("managerNotes" in body) employee.managerNotes = text(body.managerNotes) || null;
    if ("active" in body) employee.employmentStatus = body.active ? "ACTIVE" : "INACTIVE";
    if ("fullName" in body && typeof body.fullName === "string" && body.fullName.trim()) {
      employee.fullName = body.fullName.trim();
    }
    if ("emergencyContact" in body) {
      if (!canViewEmergencyContact(user)) {
        forbidden = true;
        return;
      }
      employee.emergencyContact = body.emergencyContact ? String(body.emergencyContact) : null;
    }
    if ("operationalPhoneApproved" in body) {
      employee.operationalPhoneApproved = Boolean(body.operationalPhoneApproved);
    }
    if ("archived" in body) {
      employee.archived = Boolean(body.archived);
      audit(state, user.userId, employee.archived ? "employee_archive" : "employee_restore", employee.id);
    } else {
      audit(state, user.userId, "employee_update", employee.id);
    }
    if ("employmentStatus" in body) audit(state, user.userId, "employee_status", employee.id);
    if ("homeUnitId" in body) audit(state, user.userId, "employee_unit", employee.id);
    employee.updatedAt = new Date().toISOString();
  });
  if (invalid) return NextResponse.json({ error: { message: invalid } }, { status: 400 });
  if (forbidden) return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  if (!found) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  return NextResponse.json({ ok: true });
}
