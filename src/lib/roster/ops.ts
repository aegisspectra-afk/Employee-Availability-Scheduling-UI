import type { ShiftType } from "../types";
import {
  REQUIRED_HEADCOUNT,
  SPECIAL_DUTY_KINDS,
  WORKERS_PENDING_MESSAGE,
} from "./constants";
import { isClockTime } from "./time";
import {
  defaultManualHeadcount,
  generateWeek,
  weekIdForStartDate,
} from "./week";
import type {
  RosterState,
  ShiftInstance,
  SpecialDutyKind,
  SpecialShift,
} from "./types";

export type OpResult =
  | { ok: true; state: RosterState }
  | { ok: false; error: string };

function fail(error: string): OpResult {
  return { ok: false, error };
}

function touch(instance: ShiftInstance, now: string, patch: Partial<ShiftInstance>): ShiftInstance {
  return { ...instance, ...patch, updatedAt: now };
}

export function createManualInstance(
  state: RosterState,
  input: {
    unitId: string;
    startDate: string;
    shiftType: ShiftType;
    startTime: string;
    endTime: string;
    nonce: string;
  },
  now: string = new Date().toISOString(),
): OpResult {
  const unit = state.units.find((item) => item.id === input.unitId && item.active);
  if (!unit) return fail("היחידה לא נמצאה");
  if (!isClockTime(input.startTime) || !isClockTime(input.endTime)) {
    return fail("שעת התחלה או סיום אינה תקינה");
  }

  const instance: ShiftInstance = {
    id: `manual-${input.unitId}-${input.startDate}-${input.shiftType}-${input.nonce}`,
    unitId: input.unitId,
    startDate: input.startDate,
    weekId: weekIdForStartDate(input.startDate),
    templateId: null,
    shiftType: input.shiftType,
    startTime: input.startTime,
    endTime: input.endTime,
    requiredHeadcount: defaultManualHeadcount(),
    source: "manual",
    cancelled: false,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    state: { ...state, instances: [...state.instances, instance] },
  };
}

/** Edits the dated instance only. The template hours stay unchanged. */
export function updateInstanceTimes(
  state: RosterState,
  instanceId: string,
  patch: {
    shiftType: ShiftType;
    startTime: string;
    endTime: string;
  },
  now: string = new Date().toISOString(),
): OpResult {
  if (!isClockTime(patch.startTime) || !isClockTime(patch.endTime)) {
    return fail("שעת התחלה או סיום אינה תקינה");
  }
  const instance = state.instances.find((item) => item.id === instanceId);
  if (!instance || instance.cancelled) return fail("המשמרת לא נמצאה");

  return {
    ok: true,
    state: {
      ...state,
      instances: state.instances.map((item) =>
        item.id === instanceId ? touch(item, now, patch) : item,
      ),
    },
  };
}

export function cancelInstance(
  state: RosterState,
  instanceId: string,
  now: string = new Date().toISOString(),
): OpResult {
  const instance = state.instances.find((item) => item.id === instanceId);
  if (!instance) return fail("המשמרת לא נמצאה");
  if (instance.cancelled) return { ok: true, state };

  return {
    ok: true,
    state: {
      ...state,
      instances: state.instances.map((item) =>
        item.id === instanceId ? touch(item, now, { cancelled: true }) : item,
      ),
      assignments: state.assignments.filter(
        (assignment) => assignment.shiftInstanceId !== instanceId,
      ),
    },
  };
}

function workersReady(state: RosterState): boolean {
  return state.workers.some((worker) => worker.active);
}

export function assignWorker(
  state: RosterState,
  instanceId: string,
  workerId: string,
  now: string = new Date().toISOString(),
): OpResult {
  if (!workersReady(state)) return fail(WORKERS_PENDING_MESSAGE);
  const worker = state.workers.find((item) => item.id === workerId && item.active);
  if (!worker) return fail("העובד לא נמצא ברשימה");
  const instance = state.instances.find((item) => item.id === instanceId && !item.cancelled);
  if (!instance) return fail("המשמרת לא נמצאה");
  if (
    state.assignments.some(
      (assignment) =>
        assignment.shiftInstanceId === instanceId && assignment.workerId === workerId,
    )
  ) {
    return fail("העובד כבר משובץ למשמרת זו");
  }

  return {
    ok: true,
    state: {
      ...state,
      assignments: [
        ...state.assignments,
        {
          id: `asg-${instanceId}-${workerId}-${now}`,
          shiftInstanceId: instanceId,
          workerId,
          assignedAt: now,
        },
      ],
    },
  };
}

export function removeAssignment(
  state: RosterState,
  assignmentId: string,
): OpResult {
  if (!workersReady(state)) return fail(WORKERS_PENDING_MESSAGE);
  if (!state.assignments.some((assignment) => assignment.id === assignmentId)) {
    return fail("השיבוץ לא נמצא");
  }
  return {
    ok: true,
    state: {
      ...state,
      assignments: state.assignments.filter((assignment) => assignment.id !== assignmentId),
    },
  };
}

export function moveAssignment(
  state: RosterState,
  assignmentId: string,
  targetInstanceId: string,
  now: string = new Date().toISOString(),
): OpResult {
  if (!workersReady(state)) return fail(WORKERS_PENDING_MESSAGE);
  const assignment = state.assignments.find((item) => item.id === assignmentId);
  if (!assignment) return fail("השיבוץ לא נמצא");
  const removed = removeAssignment(state, assignmentId);
  if (!removed.ok) return removed;
  return assignWorker(removed.state, targetInstanceId, assignment.workerId, now);
}

export function assignmentBlockedReason(state: RosterState): string | null {
  return workersReady(state) ? null : WORKERS_PENDING_MESSAGE;
}

function isSpecialDutyKind(value: string): value is SpecialDutyKind {
  return (SPECIAL_DUTY_KINDS as readonly string[]).includes(value);
}

function isDateId(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** Creates a special-area shift only from hours the user typed. */
export function createSpecialShift(
  state: RosterState,
  input: {
    kind: string;
    startDate: string;
    startTime: string;
    endTime: string;
    nonce: string;
  },
  now: string = new Date().toISOString(),
): OpResult {
  if (!isSpecialDutyKind(input.kind)) return fail("סוג המשמרת אינו תקין");
  if (!isDateId(input.startDate)) return fail("יש להזין תאריך");
  if (!input.startTime || !input.endTime) return fail("יש להזין שעת התחלה ושעת סיום");
  if (!isClockTime(input.startTime) || !isClockTime(input.endTime)) {
    return fail("שעת התחלה או סיום אינה תקינה");
  }

  const shift: SpecialShift = {
    id: `special-${input.kind}-${input.startDate}-${input.nonce}`,
    kind: input.kind,
    startDate: input.startDate,
    weekId: weekIdForStartDate(input.startDate),
    startTime: input.startTime,
    endTime: input.endTime,
    cancelled: false,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    state: {
      ...state,
      specialShifts: [...(state.specialShifts ?? []), shift],
    },
  };
}

export function updateSpecialShift(
  state: RosterState,
  shiftId: string,
  patch: { startTime: string; endTime: string },
  now: string = new Date().toISOString(),
): OpResult {
  if (!isClockTime(patch.startTime) || !isClockTime(patch.endTime)) {
    return fail("שעת התחלה או סיום אינה תקינה");
  }
  const shift = (state.specialShifts ?? []).find((item) => item.id === shiftId);
  if (!shift || shift.cancelled) return fail("המשמרת לא נמצאה");

  return {
    ok: true,
    state: {
      ...state,
      specialShifts: state.specialShifts.map((item) =>
        item.id === shiftId ? { ...item, ...patch, updatedAt: now } : item,
      ),
    },
  };
}

export function cancelSpecialShift(
  state: RosterState,
  shiftId: string,
  now: string = new Date().toISOString(),
): OpResult {
  const shift = (state.specialShifts ?? []).find((item) => item.id === shiftId);
  if (!shift) return fail("המשמרת לא נמצאה");
  if (shift.cancelled) return { ok: true, state };

  return {
    ok: true,
    state: {
      ...state,
      specialShifts: state.specialShifts.map((item) =>
        item.id === shiftId ? { ...item, cancelled: true, updatedAt: now } : item,
      ),
      assignments: state.assignments.filter(
        (assignment) => assignment.shiftInstanceId !== shiftId,
      ),
    },
  };
}

/**
 * Rebuilds one week from the active templates and clears that week's local
 * assignments and user-defined special shifts. Other weeks and the
 * availability form are left unchanged.
 */
export function resetWeekToTemplates(
  state: RosterState,
  weekId: string,
  now: string = new Date().toISOString(),
): RosterState {
  const removedIds = new Set<string>();
  for (const instance of state.instances) {
    if (instance.weekId === weekId) removedIds.add(instance.id);
  }
  for (const shift of state.specialShifts ?? []) {
    if (shift.weekId === weekId) removedIds.add(shift.id);
  }

  const cleared: RosterState = {
    ...state,
    instances: state.instances.filter((instance) => instance.weekId !== weekId),
    specialShifts: (state.specialShifts ?? []).filter((shift) => shift.weekId !== weekId),
    assignments: state.assignments.filter(
      (assignment) => !removedIds.has(assignment.shiftInstanceId),
    ),
    generatedWeekIds: state.generatedWeekIds.filter((id) => id !== weekId),
  };

  return generateWeek(cleared, weekId, now);
}

export { REQUIRED_HEADCOUNT };
