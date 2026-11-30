import type { AvailabilityEntry, PersistedState, ShiftType } from "../types";
import { EMPLOYEE, SHIFTS } from "../constants";
import { createEmptyEntries } from "../availability-utils";
import { getWeekId, shiftWeek } from "../week-utils";
import { DEFAULT_RULES } from "./constants";
import { dateForDay } from "./time";
import type {
  Assignment,
  ExternalAssignment,
  RosterEmployee,
  SchedulingState,
  ShiftSlot,
} from "./types";

/**
 * ── Demo "repositories" ───────────────────────────────────────────────
 * Static reference data. Kept apart from actual assignments (persisted)
 * and from submitted availability so each can later be swapped for an
 * API / database without touching the fit engine.
 */

/** The employee who uses the availability form in the demo. */
export const FORM_EMPLOYEE_ID = "emp-1";

export const ROSTER: RosterEmployee[] = [
  {
    id: FORM_EMPLOYEE_ID,
    name: EMPLOYEE.name,
    role: EMPLOYEE.role,
    certifications: ["patrol", "weapon"],
    usesAvailabilityForm: true,
  },
  {
    id: "emp-2",
    name: "דנה לוי",
    role: "סייר",
    certifications: ["patrol", "weapon"],
  },
  {
    id: "emp-3",
    name: "יוסי כהן",
    role: "סייר בכיר",
    certifications: ["patrol", "weapon"],
  },
  {
    id: "emp-4",
    name: "מיכל אברהם",
    role: "סיירת · סטודנטית",
    certifications: ["patrol"],
    weeklyTargetHours: 12,
  },
  {
    id: "emp-5",
    name: "רועי ביטון",
    role: "סייר",
    certifications: ["patrol", "weapon"],
  },
  {
    id: "emp-6",
    name: "נועה שמש",
    role: "סיירת",
    certifications: ["patrol", "weapon"],
  },
  {
    id: "emp-7",
    name: "עומר חדד",
    role: "סייר מתחיל",
    certifications: ["patrol"],
  },
];

/**
 * Submitted availability of the other employees (repeats every week).
 * One string per day (Sun…Sat); characters = morning / afternoon / night,
 * "1" = available, "0" = not available / not submitted.
 * The form user's availability is read live from the shared form state.
 */
const AVAILABILITY_PATTERNS: Record<string, string[]> = {
  "emp-2": ["100", "011", "110", "100", "111", "000", "000"],
  "emp-3": ["001", "101", "001", "110", "011", "100", "000"],
  "emp-4": ["100", "110", "110", "110", "100", "000", "000"],
  "emp-5": ["111", "101", "100", "100", "011", "111", "011"],
  "emp-6": ["000", "010", "011", "001", "000", "100", "100"],
  "emp-7": ["110", "111", "110", "111", "111", "000", "110"],
};

const SHIFT_ORDER: ShiftType[] = SHIFTS.map((s) => s.type);

export function getAvailabilityPattern(
  employeeId: string,
): AvailabilityEntry[] | null {
  const pattern = AVAILABILITY_PATTERNS[employeeId];
  if (!pattern) return null;

  return createEmptyEntries().map((entry) => {
    const bit = pattern[entry.day]?.[SHIFT_ORDER.indexOf(entry.shift)];
    return { ...entry, status: bit === "1" ? "available" : "unavailable" };
  });
}

/** Weekly-repeating assignments in other units (block the employee here). */
const EXTERNAL_PATTERNS: Array<{
  employeeId: string;
  dayIndex: number;
  shift: ShiftType;
  unitLabel: string;
}> = [
  { employeeId: "emp-5", dayIndex: 3, shift: "morning", unitLabel: "גוש דן 2" },
];

export function expandExternalAssignments(
  weekIds: string[],
): ExternalAssignment[] {
  const result: ExternalAssignment[] = [];
  for (const weekId of weekIds) {
    for (const p of EXTERNAL_PATTERNS) {
      const date = dateForDay(weekId, p.dayIndex);
      result.push({
        id: `ext-${p.employeeId}-${date}-${p.shift}`,
        employeeId: p.employeeId,
        date,
        shift: p.shift,
        unitLabel: p.unitLabel,
      });
    }
  }
  return result;
}

export function getEmployeeById(id: string): RosterEmployee | undefined {
  return ROSTER.find((e) => e.id === id);
}

export function assignmentId(slot: ShiftSlot): string {
  return `asg-${slot.date}-${slot.shift}`;
}

/** Initial schedule: exactly one employee in each of the three shifts. */
export function createSeedAssignments(weekId: string): Assignment[] {
  const seeds: Array<{ employeeId: string; dayIndex: number; shift: ShiftType }> = [
    { employeeId: "emp-4", dayIndex: 0, shift: "morning" },
    { employeeId: "emp-2", dayIndex: 1, shift: "afternoon" },
    { employeeId: "emp-3", dayIndex: 2, shift: "night" },
  ];
  return seeds.map((s) => {
    const slot: ShiftSlot = { date: dateForDay(weekId, s.dayIndex), shift: s.shift };
    return { id: assignmentId(slot), employeeId: s.employeeId, ...slot };
  });
}

export function createInitialScheduling(
  weekId: string = getWeekId(),
): SchedulingState {
  return {
    seedWeekId: weekId,
    assignments: createSeedAssignments(weekId),
    rules: { ...DEFAULT_RULES },
  };
}

/**
 * Makes sure the scheduling slice exists and that the demo schedule rolls
 * forward when a new calendar week starts (past assignments are kept).
 */
export function ensureScheduling(state: PersistedState): PersistedState {
  const currentWeekId = getWeekId();
  const existing = state.scheduling;

  if (!existing) {
    return { ...state, scheduling: createInitialScheduling(currentWeekId) };
  }

  const rules = { ...DEFAULT_RULES, ...existing.rules };
  const hasCurrentWeek = existing.assignments.some(
    (a) => a.date >= currentWeekId && a.date < shiftWeek(currentWeekId, 1),
  );

  if (existing.seedWeekId < currentWeekId && !hasCurrentWeek) {
    return {
      ...state,
      scheduling: {
        seedWeekId: currentWeekId,
        rules,
        assignments: [
          ...existing.assignments,
          ...createSeedAssignments(currentWeekId),
        ],
      },
    };
  }

  return { ...state, scheduling: { ...existing, rules } };
}