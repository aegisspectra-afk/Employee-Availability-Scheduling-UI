import type { ShiftType } from "../types";
import {
  REQUIRED_HEADCOUNT,
  SHIFT_TYPE_LABELS,
  SPECIAL_DUTY_KINDS,
} from "./constants";
import {
  availabilityRefusal,
  workerShiftBlock,
} from "./candidates";
import { isClockTime, weekdayOfDate } from "./time";
import {
  previewDayStructure,
  type DayStructure,
} from "./structure";
import {
  defaultManualHeadcount,
  generateWeek,
  templateInstanceId,
  weekIdForStartDate,
} from "./week";
import type {
  AssignmentLogAction,
  AssignmentLogEntry,
  AvailabilityCellRef,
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

const LOG_LIMIT = 200;

function workerLabel(state: RosterState, workerId: string): string {
  return (
    state.workers.find((worker) => worker.id === workerId)?.displayName ?? workerId
  );
}

function unitLabel(state: RosterState, unitId: string): string {
  return state.units.find((unit) => unit.id === unitId)?.nameHe ?? unitId;
}

function shiftLabel(state: RosterState, instance: ShiftInstance): string {
  return `${unitLabel(state, instance.unitId)} · ${instance.startDate} · ${SHIFT_TYPE_LABELS[instance.shiftType]}`;
}

function withLog(
  state: RosterState,
  entry: Omit<AssignmentLogEntry, "id">,
): RosterState {
  const next: AssignmentLogEntry = {
    ...entry,
    id: `log-${entry.at}-${entry.action}-${state.assignmentLog?.length ?? 0}`,
  };
  const log = [...(state.assignmentLog ?? []), next];
  return {
    ...state,
    assignmentLog: log.slice(-LOG_LIMIT),
  };
}

function logAction(
  state: RosterState,
  weekId: string,
  action: AssignmentLogAction,
  summary: string,
  at: string,
): RosterState {
  return withLog(state, { at, weekId, action, summary });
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

function shiftsOfType(
  state: RosterState,
  unitId: string,
  startDate: string,
  shiftType: ShiftType,
): ShiftInstance[] {
  return state.instances
    .filter(
      (instance) =>
        instance.unitId === unitId &&
        instance.startDate === startDate &&
        instance.shiftType === shiftType &&
        !instance.cancelled,
    )
    .slice()
    .sort((left, right) => {
      if (left.source !== right.source) return left.source === "template" ? -1 : 1;
      return left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id);
    });
}

/**
 * Adds another dated shift of the same type. Hours start from the existing
 * shift, or from that unit's template when the day has none. Templates stay unchanged.
 */
export function addShiftOfType(
  state: RosterState,
  unitId: string,
  startDate: string,
  shiftType: ShiftType,
  now: string = new Date().toISOString(),
): OpResult {
  const existing = shiftsOfType(state, unitId, startDate, shiftType);
  const source = existing[0];
  const template = state.templates.find(
    (item) =>
      item.active &&
      item.unitId === unitId &&
      item.weekday === weekdayOfDate(startDate) &&
      item.shiftType === shiftType,
  );
  const startTime = source?.startTime ?? template?.startTime;
  const endTime = source?.endTime ?? template?.endTime;
  if (!startTime || !endTime) {
    return fail("אין שעות למשמרת זו. יש להגדיר שעות לפני הוספת משמרת נוספת");
  }

  const created = createManualInstance(
    state,
    {
      unitId,
      startDate,
      shiftType,
      startTime,
      endTime,
      nonce: `${now}-${existing.length + 1}`,
    },
    now,
  );
  if (!created.ok) return created;

  return {
    ok: true,
    state: logAction(
      created.state,
      weekIdForStartDate(startDate),
      "add",
      `נוספה ${SHIFT_TYPE_LABELS[shiftType]} נוספת ב${unitLabel(created.state, unitId)} · ${startDate}`,
      now,
    ),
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

  const nextState: RosterState = {
    ...state,
    instances: state.instances.map((item) =>
      item.id === instanceId ? touch(item, now, patch) : item,
    ),
  };
  const edited = nextState.instances.find((item) => item.id === instanceId);
  if (!edited) return fail("המשמרת לא נמצאה");
  for (const assignment of nextState.assignments) {
    if (assignment.shiftInstanceId !== instanceId) continue;
    const blocked = workerShiftBlock(nextState, edited, assignment.workerId, [
      assignment.id,
    ]);
    if (blocked) return fail(blocked);
  }

  return { ok: true, state: nextState };
}

export function cancelInstance(
  state: RosterState,
  instanceId: string,
  now: string = new Date().toISOString(),
): OpResult {
  const instance = state.instances.find((item) => item.id === instanceId);
  if (!instance) return fail("המשמרת לא נמצאה");
  if (instance.cancelled) return { ok: true, state };

  const assigned = state.assignments.filter(
    (assignment) => assignment.shiftInstanceId === instanceId,
  );
  if (assigned.length > 0) {
    const names = assigned
      .map((assignment) => workerLabel(state, assignment.workerId))
      .join(", ");
    return fail(`לא ניתן למחוק משמרת עם עובדים משובצים: ${names}`);
  }

  return {
    ok: true,
    state: logAction(
      {
        ...state,
        instances: state.instances.map((item) =>
          item.id === instanceId ? touch(item, now, { cancelled: true }) : item,
        ),
      },
      instance.weekId,
      "delete",
      `נמחקה ${shiftLabel(state, instance)}`,
      now,
    ),
  };
}

/** Changes one unit's dated shifts. Templates stay unchanged. Assignments are not dropped. */
export function applyDayStructure(
  state: RosterState,
  unitId: string,
  startDate: string,
  structure: DayStructure,
  now: string = new Date().toISOString(),
): OpResult {
  const preview = previewDayStructure(state, unitId, startDate, structure);
  if (preview.blockedNames.length > 0) {
    return fail(
      `לא ניתן לשנות את מבנה המשמרות לפני העברה או הסרה של: ${preview.blockedNames.join(", ")}`,
    );
  }

  let next = state;
  const weekId = weekIdForStartDate(startDate);
  const weekday = weekdayOfDate(startDate);

  for (const shift of preview.shifts) {
    if (shift.action === "keep") continue;
    if (shift.action === "cancel") {
      if (!shift.instanceId) continue;
      const assigned = next.assignments.filter(
        (assignment) => assignment.shiftInstanceId === shift.instanceId,
      );
      if (assigned.length > 0) {
        const names = assigned
          .map((assignment) => workerLabel(next, assignment.workerId))
          .join(", ");
        return fail(
          `לא ניתן לשנות את מבנה המשמרות לפני העברה או הסרה של: ${names}`,
        );
      }
      next = {
        ...next,
        instances: next.instances.map((instance) =>
          instance.id === shift.instanceId
            ? touch(instance, now, { cancelled: true })
            : instance,
        ),
      };
      continue;
    }

    const template = next.templates.find(
      (item) =>
        item.unitId === unitId &&
        item.weekday === weekday &&
        item.shiftType === shift.shiftType &&
        item.active,
    );
    const preferredId = template ? templateInstanceId(template.id, startDate) : null;
    const existing =
      (shift.instanceId
        ? next.instances.find((instance) => instance.id === shift.instanceId)
        : undefined) ??
      (preferredId
        ? next.instances.find((instance) => instance.id === preferredId)
        : undefined);

    if (existing) {
      next = {
        ...next,
        instances: next.instances.map((instance) =>
          instance.id === existing.id
            ? touch(instance, now, {
                cancelled: false,
                startTime: shift.startTime,
                endTime: shift.endTime,
                shiftType: shift.shiftType,
              })
            : instance,
        ),
      };
    } else {
      const created = createManualInstance(
        next,
        {
          unitId,
          startDate,
          shiftType: shift.shiftType,
          startTime: shift.startTime,
          endTime: shift.endTime,
          nonce: `${shift.shiftType}-${now}`,
        },
        now,
      );
      if (!created.ok) return created;
      next = created.state;
    }
  }

  for (const instance of next.instances) {
    if (instance.unitId !== unitId || instance.startDate !== startDate || instance.cancelled) {
      continue;
    }
    for (const assignment of next.assignments) {
      if (assignment.shiftInstanceId !== instance.id) continue;
      const blocked = workerShiftBlock(next, instance, assignment.workerId, [assignment.id]);
      if (blocked) return fail(blocked);
    }
  }

  return {
    ok: true,
    state: logAction(
      next,
      weekId,
      "structure",
      structure === "two-twelve"
        ? `עודכן מבנה ${preview.unitName} ב־${startDate} לשתי משמרות של 12 שעות`
        : `עודכן מבנה ${preview.unitName} ב־${startDate} למשמרות התבנית`,
      now,
    ),
  };
}

function assignmentBlock(
  state: RosterState,
  instance: ShiftInstance,
  workerId: string,
  ignoreAssignmentId?: string,
): string | null {
  const worker = state.workers.find((item) => item.id === workerId);
  if (!worker) return "העובד לא נמצא ברשימה";
  if (!worker.active) return "העובד אינו פעיל";
  if (instance.cancelled) return "המשמרת לא נמצאה";

  const onShift = state.assignments.filter(
    (assignment) =>
      assignment.shiftInstanceId === instance.id &&
      assignment.id !== ignoreAssignmentId,
  );
  if (onShift.some((assignment) => assignment.workerId === workerId)) {
    return "העובד כבר משובץ במשמרת זו";
  }
  if (onShift.length >= instance.requiredHeadcount) {
    return "המשמרת מלאה";
  }

  const scheduleBlock = workerShiftBlock(
    state,
    instance,
    workerId,
    ignoreAssignmentId ? [ignoreAssignmentId] : [],
  );
  if (scheduleBlock) return scheduleBlock;

  return availabilityRefusal(state, instance, workerId);
}

/** Manual assignment. A worker who did not submit stays assignable. */
export function assignWorker(
  state: RosterState,
  instanceId: string,
  workerId: string,
  now: string = new Date().toISOString(),
): OpResult {
  const instance = state.instances.find((item) => item.id === instanceId);
  if (!instance || instance.cancelled) return fail("המשמרת לא נמצאה");
  const blocked = assignmentBlock(state, instance, workerId);
  if (blocked) return fail(blocked);

  return {
    ok: true,
    state: logAction(
      {
        ...state,
        assignments: [
          ...state.assignments,
          {
            id: `assign-${instanceId}-${workerId}-${now}`,
            shiftInstanceId: instanceId,
            workerId,
            assignedAt: now,
          },
        ],
      },
      instance.weekId,
      "assign",
      `שובץ ${workerLabel(state, workerId)} ב${shiftLabel(state, instance)}`,
      now,
    ),
  };
}

export function removeAssignment(
  state: RosterState,
  assignmentId: string,
  now: string = new Date().toISOString(),
): OpResult {
  const assignment = state.assignments.find((item) => item.id === assignmentId);
  if (!assignment) return fail("השיבוץ לא נמצא");
  const instance = state.instances.find(
    (item) => item.id === assignment.shiftInstanceId,
  );
  return {
    ok: true,
    state: logAction(
      {
        ...state,
        assignments: state.assignments.filter((item) => item.id !== assignmentId),
      },
      instance?.weekId ?? "",
      "remove",
      instance
        ? `הוסר ${workerLabel(state, assignment.workerId)} מ${shiftLabel(state, instance)}`
        : `הוסר ${workerLabel(state, assignment.workerId)}`,
      now,
    ),
  };
}

export function moveAssignment(
  state: RosterState,
  assignmentId: string,
  targetInstanceId: string,
  now: string = new Date().toISOString(),
): OpResult {
  const assignment = state.assignments.find((item) => item.id === assignmentId);
  if (!assignment) return fail("השיבוץ לא נמצא");
  if (assignment.shiftInstanceId === targetInstanceId) {
    return fail("העובד כבר משובץ במשמרת זו");
  }
  const target = state.instances.find((item) => item.id === targetInstanceId);
  if (!target || target.cancelled) return fail("המשמרת לא נמצאה");
  const blocked = assignmentBlock(
    state,
    target,
    assignment.workerId,
    assignment.id,
  );
  if (blocked) return fail(blocked);

  const source = state.instances.find(
    (item) => item.id === assignment.shiftInstanceId,
  );
  return {
    ok: true,
    state: logAction(
      {
        ...state,
        assignments: state.assignments.map((item) =>
          item.id === assignmentId
            ? { ...item, shiftInstanceId: targetInstanceId, assignedAt: now }
            : item,
        ),
      },
      target.weekId,
      "move",
      source
        ? `הועבר ${workerLabel(state, assignment.workerId)} מ${shiftLabel(state, source)} אל ${shiftLabel(state, target)}`
        : `הועבר ${workerLabel(state, assignment.workerId)} אל ${shiftLabel(state, target)}`,
      now,
    ),
  };
}

/**
 * Moves one assignment, or exchanges two assignments, in one state change.
 * The caller saves the returned state once.
 */
export function relocateAssignment(
  state: RosterState,
  assignmentId: string,
  targetInstanceId: string,
  targetAssignmentId: string | null,
  now: string = new Date().toISOString(),
): OpResult {
  if (!targetAssignmentId) {
    return moveAssignment(state, assignmentId, targetInstanceId, now);
  }

  const source = state.assignments.find((item) => item.id === assignmentId);
  const target = state.assignments.find((item) => item.id === targetAssignmentId);
  if (!source || !target) return fail("השיבוץ לא נמצא");
  if (source.id === target.id) return fail("העובד כבר משובץ במשמרת זו");
  if (target.shiftInstanceId !== targetInstanceId) {
    return fail("המשמרת לא נמצאה");
  }
  if (source.shiftInstanceId === target.shiftInstanceId) {
    return fail("העובד כבר משובץ במשמרת זו");
  }

  const sourceInstance = state.instances.find(
    (item) => item.id === source.shiftInstanceId,
  );
  const targetInstance = state.instances.find(
    (item) => item.id === target.shiftInstanceId,
  );
  if (!sourceInstance || sourceInstance.cancelled || !targetInstance || targetInstance.cancelled) {
    return fail("המשמרת לא נמצאה");
  }

  const swapped: RosterState = {
    ...state,
    assignments: state.assignments.map((item) => {
      if (item.id === source.id) {
        return { ...item, shiftInstanceId: target.shiftInstanceId, assignedAt: now };
      }
      if (item.id === target.id) {
        return { ...item, shiftInstanceId: source.shiftInstanceId, assignedAt: now };
      }
      return item;
    }),
  };

  const sourceBlock = assignmentBlock(
    swapped,
    targetInstance,
    source.workerId,
    source.id,
  );
  if (sourceBlock) return fail(sourceBlock);
  const targetBlock = assignmentBlock(
    swapped,
    sourceInstance,
    target.workerId,
    target.id,
  );
  if (targetBlock) return fail(targetBlock);

  return {
    ok: true,
    state: logAction(
      swapped,
      targetInstance.weekId,
      "swap",
      `הוחלפו ${workerLabel(state, source.workerId)} ב${shiftLabel(state, sourceInstance)} ו${workerLabel(state, target.workerId)} ב${shiftLabel(state, targetInstance)}`,
      now,
    ),
  };
}

/** Replaces the assigned worker on the same shift. */
export function replaceAssignment(
  state: RosterState,
  assignmentId: string,
  workerId: string,
  now: string = new Date().toISOString(),
): OpResult {
  const assignment = state.assignments.find((item) => item.id === assignmentId);
  if (!assignment) return fail("השיבוץ לא נמצא");
  if (assignment.workerId === workerId) return fail("העובד כבר משובץ במשמרת זו");
  const without = {
    ...state,
    assignments: state.assignments.filter((item) => item.id !== assignmentId),
  };
  const assigned = assignWorker(without, assignment.shiftInstanceId, workerId, now);
  if (!assigned.ok) return assigned;
  const instance = state.instances.find(
    (item) => item.id === assignment.shiftInstanceId,
  );
  // assignWorker already logged the add. Replace that last entry with one replace summary.
  const log = [...(assigned.state.assignmentLog ?? [])];
  log.pop();
  return {
    ok: true,
    state: logAction(
      { ...assigned.state, assignmentLog: log },
      instance?.weekId ?? "",
      "assign",
      instance
        ? `הוחלף ${workerLabel(state, assignment.workerId)} ב${workerLabel(state, workerId)} ב${shiftLabel(state, instance)}`
        : `הוחלף שיבוץ`,
      now,
    ),
  };
}

export function updateInstanceHeadcount(
  state: RosterState,
  instanceId: string,
  requiredHeadcount: number,
  now: string = new Date().toISOString(),
): OpResult {
  if (!Number.isInteger(requiredHeadcount) || requiredHeadcount < 1) {
    return fail("התקן חייב להיות מספר שלם של לפחות 1");
  }
  const instance = state.instances.find((item) => item.id === instanceId);
  if (!instance || instance.cancelled) return fail("המשמרת לא נמצאה");
  const assigned = state.assignments.filter(
    (item) => item.shiftInstanceId === instanceId,
  ).length;
  if (assigned > requiredHeadcount) {
    return fail("התקן נמוך ממספר המשובצים");
  }
  return {
    ok: true,
    state: {
      ...state,
      instances: state.instances.map((item) =>
        item.id === instanceId
          ? touch(item, now, { requiredHeadcount })
          : item,
      ),
    },
  };
}

export function updateWorkerProfile(
  state: RosterState,
  workerId: string,
  patch: { role: string; unit: string },
): OpResult {
  const worker = state.workers.find((item) => item.id === workerId);
  if (!worker) return fail("העובד לא נמצא ברשימה");
  return {
    ok: true,
    state: {
      ...state,
      workers: state.workers.map((item) =>
        item.id === workerId
          ? { ...item, role: patch.role.trim(), unit: patch.unit.trim() }
          : item,
      ),
    },
  };
}

export function setWeekPublished(
  state: RosterState,
  weekId: string,
  published: boolean,
  now: string = new Date().toISOString(),
): OpResult {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekId)) return fail("השבוע אינו תקין");
  const current = new Set(state.publishedWeekIds ?? []);
  const already = current.has(weekId);
  if (published === already) {
    return {
      ok: true,
      state,
    };
  }
  if (published) current.add(weekId);
  else current.delete(weekId);
  return {
    ok: true,
    state: logAction(
      { ...state, publishedWeekIds: [...current] },
      weekId,
      published ? "publish" : "unpublish",
      published
        ? "הסידור פורסם מקומית לשבוע זה"
        : "הפרסום המקומי בוטל לשבוע זה",
      now,
    ),
  };
}

export function assignmentBlockedReason(
  state: RosterState,
  instanceId: string,
  workerId: string,
): string | null {
  const instance = state.instances.find((item) => item.id === instanceId);
  if (!instance || instance.cancelled) return "המשמרת לא נמצאה";
  return assignmentBlock(state, instance, workerId);
}

function isAvailabilityCell(value: AvailabilityCellRef): boolean {
  return (
    Number.isInteger(value.day) &&
    value.day >= 0 &&
    value.day <= 6 &&
    (value.shift === "morning" ||
      value.shift === "afternoon" ||
      value.shift === "night")
  );
}

/** Stores only the cells this worker marked. Does not assign anyone. */
export function submitWorkerAvailability(
  state: RosterState,
  input: {
    workerId: string;
    weekId: string;
    available: AvailabilityCellRef[];
  },
  now: string = new Date().toISOString(),
): OpResult {
  const worker = state.workers.find((item) => item.id === input.workerId && item.active);
  if (!worker) return fail("העובד לא נמצא ברשימה");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.weekId)) return fail("השבוע אינו תקין");
  if (!input.available.every(isAvailabilityCell)) {
    return fail("תא זמינות אינו תקין");
  }

  const unique = new Map<string, AvailabilityCellRef>();
  for (const cell of input.available) {
    unique.set(`${cell.day}-${cell.shift}`, { day: cell.day, shift: cell.shift });
  }

  const nextSubmission = {
    workerId: input.workerId,
    weekId: input.weekId,
    submittedAt: now,
    available: [...unique.values()],
  };
  const rest = (state.availabilitySubmissions ?? []).filter(
    (item) => !(item.workerId === input.workerId && item.weekId === input.weekId),
  );

  return {
    ok: true,
    state: {
      ...state,
      availabilitySubmissions: [...rest, nextSubmission],
    },
  };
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
