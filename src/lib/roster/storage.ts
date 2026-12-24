import { STORAGE_KEY } from "../constants";
import { createInitialRosterState, seedTemplates } from "./catalog";
import { GAD5_UNIT_ID, ROSTER_STORAGE_KEY, ROSTER_STORAGE_VERSION } from "./constants";
import type {
  AssignmentLogEntry,
  RosterState,
  ShiftAssignment,
  ShiftTemplate,
  SpecialShift,
  Worker,
  WorkerAvailabilitySubmission,
} from "./types";
import { instanceFromTemplate, templateInstanceId, weekDates } from "./week";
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

function textField(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function mergedWorkers(saved: Worker[]): Worker[] {
  const byId = new Map(
    Array.isArray(saved) ? saved.map((worker) => [worker.id, worker]) : [],
  );
  return seedWorkers().map((worker) => {
    const previous = byId.get(worker.id);
    return {
      ...worker,
      role: textField(previous?.role),
      unit: textField(previous?.unit),
    };
  });
}

function mergedTemplates(saved: ShiftTemplate[]): ShiftTemplate[] {
  const templates = Array.isArray(saved) ? saved.slice() : [];
  const known = new Set(templates.map((template) => template.id));
  for (const template of seedTemplates()) {
    if (!known.has(template.id)) templates.push(template);
  }
  return templates;
}

/** Adds the approved Gad-5 Saturday shifts to weeks that were already built. */
function withGad5SaturdayShifts(state: RosterState): RosterState {
  const existing = new Set(state.instances.map((instance) => instance.id));
  const created = [];
  for (const weekId of state.generatedWeekIds) {
    const saturday = weekDates(weekId)[6];
    for (const template of state.templates) {
      if (
        !template.active ||
        template.unitId !== GAD5_UNIT_ID ||
        template.weekday !== 6
      ) {
        continue;
      }
      const id = templateInstanceId(template.id, saturday);
      if (existing.has(id)) continue;
      created.push(
        instanceFromTemplate(template, saturday, weekId, template.updatedAt),
      );
      existing.add(id);
    }
  }
  if (created.length === 0) return state;
  return { ...state, instances: [...state.instances, ...created] };
}

function keptLog(entries: AssignmentLogEntry[] | undefined): AssignmentLogEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.filter(
    (entry) =>
      entry &&
      typeof entry.id === "string" &&
      typeof entry.summary === "string" &&
      typeof entry.weekId === "string",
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
  const withTemplates = withGad5SaturdayShifts({
    ...state,
    templates: mergedTemplates(state.templates),
    workers: mergedWorkers(state.workers),
    specialShifts: specialShifts as SpecialShift[],
    availabilitySubmissions: submissions as WorkerAvailabilitySubmission[],
    publishedWeekIds: Array.isArray(state.publishedWeekIds)
      ? state.publishedWeekIds.filter((id) => typeof id === "string")
      : [],
    assignmentLog: keptLog(state.assignmentLog),
  });
  const assignments = Array.isArray(state.assignments)
    ? keptAssignments(state.assignments, withTemplates, known)
    : [];
  return {
    ...withTemplates,
    assignments,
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
