import { seedTemplates, PATROL_UNITS } from "@/lib/roster/catalog";
import { seedWorkers } from "@/lib/roster/workers";
import { hashPassword, hmacNationalId } from "./crypto";
import type { AuthAccount, EmployeeRecord, WorkforceState } from "./types";

const ORG = "45";
const DEMO_PASSWORD = "DemoG1-Access1";

function employeeFromName(fullName: string, index: number, now: string): EmployeeRecord {
  return {
    id: `emp-${String(index + 1).padStart(2, "0")}`,
    organizationId: ORG,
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
    personnelCode: `P-${String(index + 1).padStart(3, "0")}`,
    homeAddress: null,
    emergencyContact: null,
    directManagerId: null,
    archived: false,
    createdAt: now,
    updatedAt: now,
    nationalId: null,
    email: null,
    birthDate: null,
    managementRole: false,
    dispatcher: false,
    primaryUnit: null,
    additionalUnits: [],
    qualifications: [],
    authorizedVehicles: [],
    seniorityYears: null,
    minShifts: null,
    minWeekendShifts: null,
    targetShifts: null,
    maxShifts: null,
    maxHours: null,
    blockedWeekdays: [],
    canWorkNights: false,
    canWorkWeekends: false,
    sabbathObserver: false,
    laborLawExempt: false,
    managerNotes: null,
  };
}

function account(partial: Omit<AuthAccount, "passwordHash" | "failedAttempts" | "lockedUntil" | "mustChangePassword">): AuthAccount {
  return {
    ...partial,
    passwordHash: hashPassword(DEMO_PASSWORD),
    failedAttempts: 0,
    lockedUntil: null,
    mustChangePassword: false,
  };
}

export function createSeedState(now = new Date().toISOString()): WorkforceState {
  const employees = seedWorkers().map((worker, index) => employeeFromName(worker.displayName, index, now));
  employees[0] = { ...employees[0], userId: "user-officer", nationalIdPresent: true, employmentStatus: "active" };

  const accounts: AuthAccount[] = [
    account({
      userId: "user-vp",
      organizationCode: ORG,
      nationalIdHmac: hmacNationalId(ORG, "100000009"),
      displayName: "סמנכ״ל",
      role: "vp",
      organizationIds: [ORG],
      unitIds: [],
      employeeId: null,
      capabilities: ["capability.admin", "capability.scheduler", "employees.account.provision"],
    }),
    account({
      userId: "user-national",
      organizationCode: ORG,
      nationalIdHmac: hmacNationalId(ORG, "100000017"),
      displayName: "מנהל מבצעים ארצי",
      role: "national_ops_manager",
      organizationIds: [ORG],
      unitIds: [],
      employeeId: null,
      capabilities: ["capability.admin", "capability.scheduler", "employees.account.provision"],
    }),
    account({
      userId: "user-regional",
      organizationCode: ORG,
      nationalIdHmac: hmacNationalId(ORG, "100000025"),
      displayName: "מנהל מבצעים מרחבי",
      role: "regional_ops_manager",
      organizationIds: [ORG],
      unitIds: [],
      employeeId: null,
      capabilities: ["capability.scheduler"],
    }),
    account({
      userId: "user-patrol",
      organizationCode: ORG,
      nationalIdHmac: hmacNationalId(ORG, "100000033"),
      displayName: "מנהל סיור",
      role: "patrol_manager",
      organizationIds: [ORG],
      unitIds: ["shefela-2", "shefela-3"],
      employeeId: null,
      capabilities: ["capability.scheduler"],
    }),
    account({
      userId: "user-officer",
      organizationCode: ORG,
      nationalIdHmac: hmacNationalId(ORG, "100000041"),
      displayName: employees[0].fullName,
      role: "patrol_officer",
      organizationIds: [ORG],
      unitIds: [],
      employeeId: employees[0].id,
      capabilities: [],
    }),
    account({
      userId: "user-control",
      organizationCode: ORG,
      nationalIdHmac: hmacNationalId(ORG, "100000058"),
      displayName: "מוקד",
      role: "control_room",
      organizationIds: [ORG],
      unitIds: [],
      employeeId: null,
      capabilities: [],
    }),
  ];

  return {
    version: 1,
    employees,
    units: PATROL_UNITS.map((unit) => ({
      id: unit.id,
      organizationId: ORG,
      nameHe: unit.nameHe,
      sortOrder: unit.sortOrder,
      operationalAddress: null,
    })),
    templates: seedTemplates().map((template) => ({
      id: template.id,
      unitId: template.unitId,
      weekday: template.weekday,
      shiftType: template.shiftType,
      startTime: template.startTime,
      endTime: template.endTime,
    })),
    shifts: [],
    assignments: [],
    availability: [],
    availabilityCycles: [],
    availabilitySubmissions: [],
    availabilityAudit: [],
    availabilityReminderKeys: [],
    leave: [],
    swaps: [],
    attendance: [],
    versions: [],
    audit: [],
    accounts,
    notifications: [],
    complianceChecks: [],
    laborRuleVersions: [
      {
        version: "il-baseline-2026-12",
        effectiveFrom: "2026-12-01",
        approvedBy: "seed",
        weeklyHours: 42,
        dailyHoursMax: 12,
        minRestHours: 8,
        weeklyRestHours: 36,
        patrolShiftHours: 8,
        handoverMinutes: 60,
        weeklyOvertimeCap: 16,
      },
    ],
    dayStructures: [],
    laborRules: {
      version: "il-baseline-2026-12",
      weeklyHours: 42,
      dailyHoursMax: 12,
      minRestHours: 8,
      weeklyRestHours: 36,
      patrolShiftHours: 8,
      handoverMinutes: 60,
      weeklyOvertimeCap: 16,
    },
  };
}

export const DEMO_LOGIN_HINTS = [
  { role: "סמנכ״ל", nationalId: "100000009" },
  { role: "מנהל ארצי", nationalId: "100000017" },
  { role: "מנהל מרחבי", nationalId: "100000025" },
  { role: "מנהל סיור", nationalId: "100000033" },
  { role: "סייר", nationalId: "100000041" },
  { role: "מוקד", nationalId: "100000058" },
] as const;

export const DEMO_PASSWORD_HINT = DEMO_PASSWORD;
