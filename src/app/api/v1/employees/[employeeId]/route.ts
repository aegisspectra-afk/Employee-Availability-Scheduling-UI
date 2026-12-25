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
      nationalId: maskNationalId(employee.nationalIdPresent),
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
      qualifications: employee.qualifications ?? [],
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
  const body = (await request.json()) as Record<string, string | boolean | number | null>;
  let found = false;
  let forbidden = false;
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
  if (forbidden) return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  if (!found) return NextResponse.json({ error: { message: "לא נמצא." } }, { status: 404 });
  return NextResponse.json({ ok: true });
}
