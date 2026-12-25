import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { addCalendarDays, weekdayOfDate } from "@/lib/roster/time";
import { TWELVE_HOUR_SHIFTS } from "@/lib/roster/structure";
import { createSeedState } from "./seed";
import type {
  AuditEntry,
  ComplianceCheckRecord,
  ComplianceFinding,
  NotificationRecord,
  WorkforceState,
} from "./types";
import { worstStatus } from "./compliance";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "workforce.json");

let memory: WorkforceState | null = null;

function normalize(state: WorkforceState): WorkforceState {
  state.notifications ??= [];
  state.availabilityCycles ??= [];
  state.availabilitySubmissions ??= [];
  state.availabilityAudit ??= [];
  state.availabilityReminderKeys ??= [];
  state.complianceChecks ??= [];
  state.dayStructures ??= [];
  state.laborRules.weeklyOvertimeCap ??= 16;
  state.laborRuleVersions ??= [
    {
      effectiveFrom: "2026-12-01",
      approvedBy: "seed",
      ...state.laborRules,
    },
  ];
  state.employees.forEach((employee, index) => {
    employee.weeklyRestDay ??= null;
    employee.personnelCode ||= `P-${String(index + 1).padStart(3, "0")}`;
    employee.homeAddress ??= null;
    employee.emergencyContact ??= null;
    employee.directManagerId ??= null;
    employee.archived ??= false;
    employee.nationalId ??= null;
    employee.email ??= null;
    employee.birthDate ??= null;
    employee.managementRole ??= false;
    employee.dispatcher ??= false;
    employee.primaryUnit ??= null;
    employee.additionalUnits ??= [];
    employee.qualifications ??= [];
    employee.authorizedVehicles ??= [];
    employee.seniorityYears ??= null;
    employee.minShifts ??= null;
    employee.minWeekendShifts ??= null;
    employee.targetShifts ??= null;
    employee.maxShifts ??= null;
    employee.maxHours ??= null;
    employee.blockedWeekdays ??= [];
    employee.canWorkNights ??= false;
    employee.canWorkWeekends ??= false;
    employee.sabbathObserver ??= false;
    employee.laborLawExempt ??= false;
    employee.managerNotes ??= null;
  });
  for (const row of state.attendance) {
    row.absent ??= false;
  }
  return state;
}

function load(): WorkforceState {
  if (memory) return memory;
  try {
    const raw = readFileSync(DATA_FILE, "utf8");
    memory = normalize(JSON.parse(raw) as WorkforceState);
    return memory;
  } catch {
    memory = createSeedState();
    persist(memory);
    return memory;
  }
}

function persist(state: WorkforceState) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DATA_FILE, JSON.stringify(state, null, 2));
}

export function getState(): WorkforceState {
  return load();
}

export function updateState(mutator: (state: WorkforceState) => void): WorkforceState {
  const state = load();
  mutator(state);
  persist(state);
  return state;
}

export function resetState(): WorkforceState {
  memory = createSeedState();
  persist(memory);
  return memory;
}

export function audit(state: WorkforceState, actorUserId: string, action: string, detail: string) {
  const entry: AuditEntry = {
    id: randomUUID(),
    at: new Date().toISOString(),
    actorUserId,
    action,
    detail,
  };
  state.audit.unshift(entry);
}

export function notify(state: WorkforceState, userId: string, title: string, body: string) {
  const entry: NotificationRecord = {
    id: randomUUID(),
    userId,
    at: new Date().toISOString(),
    title,
    body,
    read: false,
  };
  state.notifications.unshift(entry);
}

export function notifyEmployee(state: WorkforceState, employeeId: string, title: string, body: string) {
  const account = state.accounts.find((item) => item.employeeId === employeeId);
  if (account) notify(state, account.userId, title, body);
}

export function recordCompliance(
  state: WorkforceState,
  input: {
    actorUserId: string;
    action: string;
    employeeId?: string | null;
    shiftId?: string | null;
    findings: ComplianceFinding[];
  },
) {
  const entry: ComplianceCheckRecord = {
    id: randomUUID(),
    at: new Date().toISOString(),
    actorUserId: input.actorUserId,
    action: input.action,
    employeeId: input.employeeId ?? null,
    shiftId: input.shiftId ?? null,
    ruleVersion: state.laborRules.version,
    findings: input.findings,
    outcome: worstStatus(input.findings),
  };
  state.complianceChecks.unshift(entry);
}

export function generateWeek(state: WorkforceState, weekStart: string) {
  const existing = state.shifts.some((shift) => shift.weekStart === weekStart);
  if (existing) return;
  for (let day = 0; day < 7; day += 1) {
    const startDate = addCalendarDays(weekStart, day);
    const weekday = weekdayOfDate(startDate);
    for (const template of state.templates.filter((item) => item.weekday === weekday)) {
      state.shifts.push({
        id: `${template.id}@${startDate}`,
        organizationId: "45",
        unitId: template.unitId,
        weekStart,
        startDate,
        shiftType: template.shiftType,
        startTime: template.startTime,
        endTime: template.endTime,
        requiredHeadcount: 1,
        cancelled: false,
        published: false,
      });
    }
  }
}

export function applyDayStructure(
  state: WorkforceState,
  unitId: string,
  date: string,
  structure: "three-eight" | "two-twelve",
): string | null {
  const dayShifts = state.shifts.filter((shift) => shift.unitId === unitId && shift.startDate === date);
  const assigned = dayShifts.some((shift) => state.assignments.some((row) => row.shiftId === shift.id));
  if (assigned) return "לא ניתן לשנות מבנה יום עם שיבוצים בלי טיפול מפורש בשיבוצים.";

  const weekStart = dayShifts[0]?.weekStart;
  if (!weekStart) return "יש ליצור את שבוע הסידור לפני שינוי מבנה.";

  if (structure === "two-twelve") {
    for (const shift of dayShifts) {
      if (shift.shiftType === "afternoon") shift.cancelled = true;
    }
    for (const target of TWELVE_HOUR_SHIFTS) {
      const existing = dayShifts.find((shift) => shift.shiftType === target.shiftType);
      if (existing) {
        existing.cancelled = false;
        existing.startTime = target.startTime;
        existing.endTime = target.endTime;
      } else {
        state.shifts.push({
          id: `${unitId}-${date}-${target.shiftType}-12h`,
          organizationId: "45",
          unitId,
          weekStart,
          startDate: date,
          shiftType: target.shiftType,
          startTime: target.startTime,
          endTime: target.endTime,
          requiredHeadcount: 1,
          cancelled: false,
          published: false,
        });
      }
    }
  } else {
    const weekday = weekdayOfDate(date);
    const templates = state.templates.filter((item) => item.unitId === unitId && item.weekday === weekday);
    for (const shift of dayShifts) {
      const template = templates.find((item) => item.shiftType === shift.shiftType);
      if (!template) {
        shift.cancelled = true;
        continue;
      }
      shift.cancelled = false;
      shift.startTime = template.startTime;
      shift.endTime = template.endTime;
    }
    for (const template of templates) {
      if (dayShifts.some((shift) => shift.shiftType === template.shiftType)) continue;
      state.shifts.push({
        id: `${template.id}@${date}`,
        organizationId: "45",
        unitId,
        weekStart,
        startDate: date,
        shiftType: template.shiftType,
        startTime: template.startTime,
        endTime: template.endTime,
        requiredHeadcount: 1,
        cancelled: false,
        published: false,
      });
    }
  }

  state.dayStructures = state.dayStructures.filter((item) => !(item.unitId === unitId && item.date === date));
  state.dayStructures.push({ unitId, date, structure });
  return null;
}

export function newId(): string {
  return randomUUID();
}
