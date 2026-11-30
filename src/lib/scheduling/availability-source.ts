import type {
  AvailabilityEntry,
  PersistedState,
  SubmissionStatus,
} from "../types";
import { createEmptyEntries, getEntry } from "../availability-utils";
import { getAvailabilityPattern } from "./demo-data";
import { dayIndexOfDate, weekIdForDate } from "./time";
import type { RosterEmployee, ShiftSlot } from "./types";

/**
 * Single read-path for "what availability did this employee submit?".
 *  - the form user  → live data from the availability form (shared state)
 *  - everyone else  → demo submissions (repository)
 */
export function getEmployeeWeekEntries(
  state: PersistedState,
  employee: RosterEmployee,
  weekId: string,
): AvailabilityEntry[] {
  if (employee.usesAvailabilityForm) {
    return state.weeks[weekId]?.entries ?? createEmptyEntries();
  }
  return getAvailabilityPattern(employee.id) ?? createEmptyEntries();
}

export function getEmployeeSubmissionStatus(
  state: PersistedState,
  employee: RosterEmployee,
  weekId: string,
): SubmissionStatus | null {
  if (!employee.usesAvailabilityForm) return "submitted";
  return state.weeks[weekId]?.submissionStatus ?? null;
}

export function isEmployeeAvailable(
  state: PersistedState,
  employee: RosterEmployee,
  slot: ShiftSlot,
): boolean {
  const entries = getEmployeeWeekEntries(
    state,
    employee,
    weekIdForDate(slot.date),
  );
  return (
    getEntry(entries, dayIndexOfDate(slot.date), slot.shift).status ===
    "available"
  );
}

export function countAvailableShifts(
  state: PersistedState,
  employee: RosterEmployee,
  weekId: string,
): number {
  return getEmployeeWeekEntries(state, employee, weekId).filter(
    (e) => e.status === "available",
  ).length;
}
