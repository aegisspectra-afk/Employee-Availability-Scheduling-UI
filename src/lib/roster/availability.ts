import { DAYS, SHIFTS } from "../constants";
import { weekdayOfDate } from "./time";
import type {
  AvailabilityMark,
  RosterState,
  ShiftType,
  WorkerAvailabilitySubmission,
} from "./types";

/** RTL week order: Sunday on the right through Saturday on the left. */
export const AVAILABILITY_COLUMNS = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
  day,
  label: DAYS[day].label,
}));

export const AVAILABILITY_ROWS = SHIFTS.map((shift) => ({
  shift: shift.type,
  label: shift.label,
}));

export const AVAILABILITY_LEGEND: Array<{
  mark: Exclude<AvailabilityMark, "empty">;
  label: string;
}> = [
  { mark: "submitted-and-assigned", label: "הגיש ושובץ" },
  { mark: "submitted-not-assigned", label: "הגיש, לא שובץ" },
  { mark: "assigned-without-submission", label: "שובץ בלי הגשה" },
];

export function submissionFor(
  submissions: WorkerAvailabilitySubmission[],
  workerId: string,
  weekId: string,
): WorkerAvailabilitySubmission | undefined {
  return submissions.find(
    (item) => item.workerId === workerId && item.weekId === weekId,
  );
}

export function cellSubmitted(
  submission: WorkerAvailabilitySubmission | undefined,
  day: number,
  shift: ShiftType,
): boolean {
  if (!submission) return false;
  return submission.available.some(
    (cell) => cell.day === day && cell.shift === shift,
  );
}

export function workerAssignedOnCell(
  state: RosterState,
  workerId: string,
  weekId: string,
  day: number,
  shift: ShiftType,
): boolean {
  const assignedIds = new Set(
    state.assignments
      .filter((assignment) => assignment.workerId === workerId)
      .map((assignment) => assignment.shiftInstanceId),
  );
  return state.instances.some(
    (instance) =>
      !instance.cancelled &&
      instance.weekId === weekId &&
      instance.shiftType === shift &&
      weekdayOfDate(instance.startDate) === day &&
      assignedIds.has(instance.id),
  );
}

export function availabilityMark(
  submitted: boolean,
  assigned: boolean,
): AvailabilityMark {
  if (submitted && assigned) return "submitted-and-assigned";
  if (submitted) return "submitted-not-assigned";
  if (assigned) return "assigned-without-submission";
  return "empty";
}

export function availabilityMarkForCell(
  state: RosterState,
  workerId: string,
  weekId: string,
  day: number,
  shift: ShiftType,
): AvailabilityMark {
  const submission = submissionFor(
    state.availabilitySubmissions ?? [],
    workerId,
    weekId,
  );
  return availabilityMark(
    cellSubmitted(submission, day, shift),
    workerAssignedOnCell(state, workerId, weekId, day, shift),
  );
}
