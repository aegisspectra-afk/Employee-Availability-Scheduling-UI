import { STORAGE_KEY } from "../constants";
import { createInitialRosterState } from "./catalog";
import { ROSTER_STORAGE_KEY, ROSTER_STORAGE_VERSION } from "./constants";
import type {
  RosterState,
  ShiftAssignment,
  SpecialShift,
  WorkerAvailabilitySubmission,
} from "./types";
import { approvedWorkerIds, seedWorkers } from "./workers";

function isRosterState(value: unknown): value is RosterState {
  if (!value || typeof value !== "object") return false;
  const state = value as RosterState;
  return (
    state.version === ROSTER_STORAGE_VERSION &&
    Array.isArray(state.units) &&
    Array.isArray(state.templates) &&
    Array.isArray(state.instances) &&
    Array.isArray(state.assignments) &&
    Array.isArray(state.workers) &&
    Array.isArray(state.generatedWeekIds)
  );
}

function keptAssignments(
  assignments: ShiftAssignment[],
  state: RosterState,
  knownWorkers: Set<string>,
): ShiftAssignment[] {
  const instanceIds = new Set(state.instances.map((instance) => instance.id));
  return assignments.filter(
    (assignment) =>
      assignment &&
      typeof assignment.id === "string" &&
      knownWorkers.has(assignment.workerId) &&
      instanceIds.has(assignment.shiftInstanceId),
  );
}

/**
 * Keep saved shifts and manager assignments, and attach the delivered worker list.
 * A fresh save still starts with no assignments.
 * Version stays 1 so an existing g1-roster-v1 save is not discarded.
 */
export function normalizeRosterState(state: RosterState): RosterState {
  const specialShifts = Array.isArray(state.specialShifts)
    ? state.specialShifts
    : [];
  const known = approvedWorkerIds();
  const submissions = Array.isArray(state.availabilitySubmissions)
    ? state.availabilitySubmissions.filter((item) => known.has(item.workerId))
    : [];
  const assignments = Array.isArray(state.assignments)
    ? keptAssignments(state.assignments, state, known)
    : [];
  return {
    ...state,
    workers: seedWorkers(),
    assignments,
    specialShifts: specialShifts as SpecialShift[],
    availabilitySubmissions: submissions as WorkerAvailabilitySubmission[],
  };
}

/** Reads only g1-roster-v1. Never touches the availability store. */
export function loadRosterState(): RosterState {
  if (typeof window === "undefined") {
    return createInitialRosterState();
  }

  try {
    const raw = window.localStorage.getItem(ROSTER_STORAGE_KEY);
    if (!raw) return createInitialRosterState();
    const parsed: unknown = JSON.parse(raw);
    if (!isRosterState(parsed)) return createInitialRosterState();
    return normalizeRosterState(parsed);
  } catch {
    return createInitialRosterState();
  }
}

export function saveRosterState(state: RosterState): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Guard used by tests and diagnostics: availability key is a different store. */
export function availabilityStorageKey(): string {
  return STORAGE_KEY;
}
