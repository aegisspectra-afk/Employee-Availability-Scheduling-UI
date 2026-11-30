import type { PersistedState } from "../types";
import { shiftWeek } from "../week-utils";
import { isEmployeeAvailable } from "./availability-source";
import {
  ROSTER,
  assignmentId,
  expandExternalAssignments,
  getEmployeeById,
} from "./demo-data";
import { UNIT_NAME } from "./constants";
import { collectBusy, evaluateFit, getWeeklyTarget, sumWeekHours } from "./fit";
import {
  describeSlotWithTime,
  getShiftDef,
  sameSlot,
  weekIdForDate,
} from "./time";
import type {
  Assignment,
  FitLevel,
  FitResult,
  RosterEmployee,
  ShiftSlot,
} from "./types";

export function getRoster(): RosterEmployee[] {
  return ROSTER;
}

export function findAssignment(
  assignments: Assignment[],
  slot: ShiftSlot,
): Assignment | undefined {
  return assignments.find((a) => sameSlot(a, slot));
}

function externalsAround(weekId: string) {
  return expandExternalAssignments([
    shiftWeek(weekId, -1),
    weekId,
    shiftWeek(weekId, 1),
  ]);
}

/** Fit of one employee for one slot — availability, assignments and rules combined. */
export function evaluateSlotFit(
  state: PersistedState,
  employee: RosterEmployee,
  slot: ShiftSlot,
): FitResult {
  return evaluateFit({
    employee,
    slot,
    assignments: state.scheduling.assignments,
    externalAssignments: externalsAround(weekIdForDate(slot.date)),
    rules: state.scheduling.rules,
    availableForSlot: isEmployeeAvailable(state, employee, slot),
  });
}

/** Fit of an existing assignment (used for board badges). */
export function evaluateExistingAssignment(
  state: PersistedState,
  assignment: Assignment,
): FitResult | null {
  const employee = getEmployeeById(assignment.employeeId);
  if (!employee) return null;
  return evaluateSlotFit(state, employee, assignment);
}

export type Candidate = {
  employee: RosterEmployee;
  fit: FitResult;
  isCurrent: boolean;
};

const LEVEL_RANK: Record<FitLevel, number> = {
  green: 0,
  orange: 1,
  grey: 2,
  red: 3,
};

export function evaluateCandidates(
  state: PersistedState,
  slot: ShiftSlot,
): Candidate[] {
  const current = findAssignment(state.scheduling.assignments, slot);
  return getRoster()
    .map((employee) => ({
      employee,
      fit: evaluateSlotFit(state, employee, slot),
      isCurrent: current?.employeeId === employee.id,
    }))
    .sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      const byLevel = LEVEL_RANK[a.fit.level] - LEVEL_RANK[b.fit.level];
      if (byLevel !== 0) return byLevel;
      return a.employee.name.localeCompare(b.employee.name, "he");
    });
}

/** Pure: returns a new list with the slot reassigned (or emptied). */
export function applyAssignment(
  assignments: Assignment[],
  slot: ShiftSlot,
  employeeId: string | null,
): Assignment[] {
  const rest = assignments.filter((a) => !sameSlot(a, slot));
  if (!employeeId) return rest;
  return [
    ...rest,
    {
      id: assignmentId(slot),
      employeeId,
      date: slot.date,
      shift: slot.shift,
    },
  ];
}

export type ChangeNotice = {
  slotLabel: string;
  messages: Array<{ employeeName: string; text: string }>;
};

function firstName(name: string): string {
  return name.split(" ")[0];
}

function buildNotice(
  slot: ShiftSlot,
  previous: RosterEmployee | null,
  next: RosterEmployee | null,
): ChangeNotice {
  const label = describeSlotWithTime(slot);
  const messages: ChangeNotice["messages"] = [];
  if (next) {
    messages.push({
      employeeName: next.name,
      text: `שלום ${firstName(next.name)}, שובצת למשמרת ${label} בניידת ${UNIT_NAME}.`,
    });
  }
  if (previous) {
    messages.push({
      employeeName: previous.name,
      text: next
        ? `שלום ${firstName(previous.name)}, המשמרת ${label} הועברה לעובד אחר ואינך משובץ אליה.`
        : `שלום ${firstName(previous.name)}, שיבוצך למשמרת ${label} בוטל.`,
    });
  }
  return { slotLabel: label, messages };
}

export type ReplacementPreview = {
  slot: ShiftSlot;
  previous: RosterEmployee | null;
  next: RosterEmployee | null;
  /** Fit of the incoming employee (null when the slot is being emptied). */
  nextFit: FitResult | null;
  /** Weekly hours of the outgoing employee: current → after the change. */
  previousHours: { before: number; after: number } | null;
  notice: ChangeNotice;
};

/**
 * Read-only: describes what a change would do. Nothing is stored and no
 * notification is produced until the manager confirms.
 */
export function previewReplacement(
  state: PersistedState,
  slot: ShiftSlot,
  employeeId: string | null,
): ReplacementPreview {
  const currentAssignment = findAssignment(state.scheduling.assignments, slot);
  const previous = currentAssignment
    ? (getEmployeeById(currentAssignment.employeeId) ?? null)
    : null;
  const next = employeeId ? (getEmployeeById(employeeId) ?? null) : null;

  let previousHours: ReplacementPreview["previousHours"] = null;
  if (previous) {
    const weekId = weekIdForDate(slot.date);
    const busy = collectBusy(
      previous.id,
      state.scheduling.assignments,
      externalsAround(weekId),
    );
    const before = sumWeekHours(busy, weekId);
    previousHours = {
      before,
      after: before - getShiftDef(slot.shift).durationHours,
    };
  }

  return {
    slot,
    previous,
    next,
    nextFit: next ? evaluateSlotFit(state, next, slot) : null,
    previousHours,
    notice: buildNotice(slot, previous, next),
  };
}

export type AssignResult =
  | { ok: true; assignments: Assignment[]; notice: ChangeNotice }
  | { ok: false; error: string };

/**
 * Guarded write: re-runs the fit engine so a hard blocker can never be
 * saved (even if the UI is bypassed), and soft exceptions need approval.
 */
export function tryAssign(
  state: PersistedState,
  slot: ShiftSlot,
  employeeId: string | null,
  options: { approved?: boolean } = {},
): AssignResult {
  const preview = previewReplacement(state, slot, employeeId);

  if (employeeId && !preview.next) {
    return { ok: false, error: "העובד לא נמצא" };
  }

  if (preview.nextFit) {
    if (!preview.nextFit.canAssign) {
      return {
        ok: false,
        error: `לא ניתן לשבץ — ${preview.nextFit.summary}`,
      };
    }
    if (preview.nextFit.needsApproval && !options.approved) {
      return { ok: false, error: "נדרש אישור מנהל מפורש לחריגה" };
    }
  }

  return {
    ok: true,
    assignments: applyAssignment(state.scheduling.assignments, slot, employeeId),
    notice: preview.notice,
  };
}

export type WeeklyLoad = {
  hours: number;
  shifts: number;
  target: number;
};

export function getWeeklyLoad(
  state: PersistedState,
  employee: RosterEmployee,
  weekId: string,
): WeeklyLoad {
  const busy = collectBusy(
    employee.id,
    state.scheduling.assignments,
    externalsAround(weekId),
  ).filter((b) => weekIdForDate(b.date) === weekId);
  return {
    hours: sumWeekHours(busy, weekId),
    shifts: busy.length,
    target: getWeeklyTarget(employee, state.scheduling.rules),
  };
}
