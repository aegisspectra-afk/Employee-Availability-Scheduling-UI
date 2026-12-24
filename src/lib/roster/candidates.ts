import { cellSubmitted, submissionFor } from "./availability";
import { assignedCount } from "./derived";
import {
  addCalendarDays,
  instanceInterval,
  intervalsOverlap,
  weekdayOfDate,
  wallClockMinutes,
} from "./time";
import type {
  ClockInterval,
  RosterState,
  ShiftInstance,
  Worker,
} from "./types";

/** Minimum rest between shifts. Exactly 8 hours is allowed. */
export const MIN_REST_MINUTES = 8 * 60;

export type CandidateTone = "green" | "orange" | "blue" | "red" | "white";

export type ShiftCandidate = {
  worker: Worker;
  tone: CandidateTone;
  label: string;
  unitMark: string | null;
  inShiftUnit: boolean;
};

export function restGapMinutes(a: ClockInterval, b: ClockInterval): number | null {
  if (intervalsOverlap(a, b)) return null;
  if (a.end <= b.start) return b.start - a.end;
  if (b.end <= a.start) return a.start - b.end;
  return null;
}

export function workerShiftBlock(
  state: RosterState,
  instance: ShiftInstance,
  workerId: string,
  ignoreAssignmentIds: string[] = [],
): string | null {
  const ignored = new Set(ignoreAssignmentIds);
  const target = instanceInterval(
    instance.startDate,
    instance.startTime,
    instance.endTime,
  );

  for (const assignment of state.assignments) {
    if (assignment.workerId !== workerId || ignored.has(assignment.id)) continue;
    const other = state.instances.find(
      (item) => item.id === assignment.shiftInstanceId,
    );
    if (!other || other.cancelled) continue;
    const otherInterval = instanceInterval(
      other.startDate,
      other.startTime,
      other.endTime,
    );
    if (intervalsOverlap(target, otherInterval)) {
      return "העובד כבר משובץ במשמרת חופפת";
    }
    const gap = restGapMinutes(target, otherInterval);
    if (gap !== null && gap < MIN_REST_MINUTES) {
      return "אין 8 שעות מנוחה בין המשמרות";
    }
  }

  return null;
}

export function submittedForShift(
  state: RosterState,
  workerId: string,
  instance: ShiftInstance,
): boolean {
  const submission = submissionFor(
    state.availabilitySubmissions ?? [],
    workerId,
    instance.weekId,
  );
  return cellSubmitted(
    submission,
    weekdayOfDate(instance.startDate),
    instance.shiftType,
  );
}

export function hasWeekSubmission(
  state: RosterState,
  workerId: string,
  weekId: string,
): boolean {
  return Boolean(
    submissionFor(state.availabilitySubmissions ?? [], workerId, weekId),
  );
}

/** Submitted for the week, but this shift was not marked. Not the same as לא הגיש. */
export function availabilityRefusal(
  state: RosterState,
  instance: ShiftInstance,
  workerId: string,
): string | null {
  if (!hasWeekSubmission(state, workerId, instance.weekId)) return null;
  if (submittedForShift(state, workerId, instance)) return null;
  return "העובד אינו יכול לעבוד במשמרת זו";
}

function dayInterval(date: string): ClockInterval {
  return {
    start: wallClockMinutes(date, "00:00"),
    end: wallClockMinutes(addCalendarDays(date, 1), "00:00"),
  };
}

export function workingOnShiftDay(
  state: RosterState,
  workerId: string,
  instance: ShiftInstance,
  ignoreAssignmentIds: string[] = [],
): boolean {
  const ignored = new Set(ignoreAssignmentIds);
  const day = dayInterval(instance.startDate);
  return state.assignments.some((assignment) => {
    if (assignment.workerId !== workerId || ignored.has(assignment.id)) return false;
    if (assignment.shiftInstanceId === instance.id) return false;
    const other = state.instances.find(
      (item) => item.id === assignment.shiftInstanceId,
    );
    if (!other || other.cancelled) return false;
    return intervalsOverlap(
      day,
      instanceInterval(other.startDate, other.startTime, other.endTime),
    );
  });
}

export function unitMarkForShift(
  worker: Worker,
  instance: ShiftInstance,
  state: RosterState,
): { unitMark: string | null; inShiftUnit: boolean } {
  const stored = worker.unit.trim();
  if (!stored) return { unitMark: null, inShiftUnit: false };
  const unit = state.units.find((item) => item.id === instance.unitId);
  const matches =
    stored === instance.unitId || (unit ? stored === unit.nameHe : false);
  return { unitMark: stored, inShiftUnit: matches };
}

export function candidateForShift(
  state: RosterState,
  instance: ShiftInstance,
  worker: Worker,
): ShiftCandidate {
  const { unitMark, inShiftUnit } = unitMarkForShift(worker, instance, state);
  const blocked = workerShiftBlock(state, instance, worker.id);
  const submittedWeek = hasWeekSubmission(state, worker.id, instance.weekId);
  const submittedShift = submittedForShift(state, worker.id, instance);

  if (blocked) {
    return {
      worker,
      tone: "orange",
      label: blocked,
      unitMark,
      inShiftUnit,
    };
  }
  if (!submittedWeek) {
    return {
      worker,
      tone: "white",
      label: "לא הגיש",
      unitMark,
      inShiftUnit,
    };
  }
  if (!submittedShift) {
    return {
      worker,
      tone: "red",
      label: "לא יכול לעבוד",
      unitMark,
      inShiftUnit,
    };
  }
  if (workingOnShiftDay(state, worker.id, instance)) {
    return {
      worker,
      tone: "blue",
      label: "עובד ביום זה",
      unitMark,
      inShiftUnit,
    };
  }
  return {
    worker,
    tone: "green",
    label: "פנוי למשמרת",
    unitMark,
    inShiftUnit,
  };
}

export function candidatesForShift(
  state: RosterState,
  instance: ShiftInstance,
  query: string,
): ShiftCandidate[] {
  const needle = query.trim();
  const rows = state.workers
    .filter((worker) => worker.active)
    .filter((worker) => !needle || worker.displayName.includes(needle))
    .map((worker) => candidateForShift(state, instance, worker));

  return rows.slice().sort((a, b) => {
    if (a.inShiftUnit !== b.inShiftUnit) return a.inShiftUnit ? -1 : 1;
    return 0;
  });
}

export function shiftHasRoom(state: RosterState, instance: ShiftInstance): boolean {
  return assignedCount(state.assignments, instance.id) < instance.requiredHeadcount;
}
