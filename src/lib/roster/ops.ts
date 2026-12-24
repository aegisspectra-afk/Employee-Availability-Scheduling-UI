import type { ShiftType } from "../types";
import { REQUIRED_HEADCOUNT, WORKERS_PENDING_MESSAGE } from "./constants";
import { isClockTime } from "./time";
import { defaultManualHeadcount, weekIdForStartDate } from "./week";
import type { RosterState, ShiftInstance } from "./types";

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

export { REQUIRED_HEADCOUNT };
