import { addCalendarDays, instanceDurationHours, instanceInterval, intervalsOverlap, weekdayOfDate } from "./time";
import { GAD5_UNIT_ID, SATURDAY_WEEKDAY } from "./constants";
import { templateInstanceId, weekDates } from "./week";
import type {
  DoubleBooking,
  MissingTemplateShift,
  Overstaffing,
  PlannedHours,
  RosterState,
  ShiftAssignment,
  ShiftInstance,
  Shortage,
  WeekDerived,
  Worker,
} from "./types";

export function assignmentsForInstance(
  assignments: ShiftAssignment[],
  instanceId: string,
): ShiftAssignment[] {
  return assignments.filter((assignment) => assignment.shiftInstanceId === instanceId);
}

export function assignedCount(
  assignments: ShiftAssignment[],
  instanceId: string,
): number {
  return assignmentsForInstance(assignments, instanceId).length;
}

export function isShortage(
  instance: ShiftInstance,
  assignments: ShiftAssignment[],
): boolean {
  if (instance.cancelled) return false;
  return assignedCount(assignments, instance.id) < instance.requiredHeadcount;
}

export function weekInstances(
  state: RosterState,
  weekId: string,
): ShiftInstance[] {
  return state.instances.filter(
    (instance) => instance.weekId === weekId && !instance.cancelled,
  );
}

export function shortagesForWeek(
  state: RosterState,
  weekId: string,
): Shortage[] {
  return weekInstances(state, weekId)
    .filter((instance) => isShortage(instance, state.assignments))
    .map((instance) => ({
      instanceId: instance.id,
      unitId: instance.unitId,
      startDate: instance.startDate,
      assigned: assignedCount(state.assignments, instance.id),
      required: instance.requiredHeadcount,
    }));
}

export function missingTemplateShiftsForWeek(
  state: RosterState,
  weekId: string,
): MissingTemplateShift[] {
  const missing: MissingTemplateShift[] = [];
  for (const startDate of weekDates(weekId)) {
    const weekday = weekdayOfDate(startDate);
    for (const template of state.templates) {
      if (!template.active || template.weekday !== weekday) continue;
      const id = templateInstanceId(template.id, startDate);
      const instance = state.instances.find((item) => item.id === id);
      // A cancelled record is an intentional dated removal, not a silent gap.
      if (!instance) {
        missing.push({
          templateId: template.id,
          unitId: template.unitId,
          startDate,
          shiftType: template.shiftType,
        });
      }
    }
  }
  return missing;
}

export function undefinedHoursSlots(
  state: RosterState,
  weekId: string,
): Array<{ unitId: string; startDate: string }> {
  const slots: Array<{ unitId: string; startDate: string }> = [];
  const gad5 = state.units.find((unit) => unit.id === GAD5_UNIT_ID);
  if (!gad5?.active) return slots;

  for (const startDate of weekDates(weekId)) {
    if (weekdayOfDate(startDate) !== SATURDAY_WEEKDAY) continue;
    const hasTemplate = state.templates.some(
      (template) =>
        template.unitId === GAD5_UNIT_ID &&
        template.weekday === SATURDAY_WEEKDAY &&
        template.active,
    );
    if (!hasTemplate) {
      slots.push({ unitId: GAD5_UNIT_ID, startDate });
    }
  }
  return slots;
}

function instanceById(
  instances: ShiftInstance[],
  id: string,
): ShiftInstance | undefined {
  return instances.find((instance) => instance.id === id);
}

/**
 * Double booking uses every stored instance, including neighbouring weeks,
 * because overnight shifts can overlap Sunday morning of the next week.
 */
export function doubleBookings(state: RosterState): DoubleBooking[] {
  const found: DoubleBooking[] = [];
  const byWorker = new Map<string, ShiftAssignment[]>();

  for (const assignment of state.assignments) {
    const list = byWorker.get(assignment.workerId) ?? [];
    list.push(assignment);
    byWorker.set(assignment.workerId, list);
  }

  for (const [workerId, assignments] of byWorker) {
    for (let i = 0; i < assignments.length; i += 1) {
      for (let j = i + 1; j < assignments.length; j += 1) {
        const left = instanceById(state.instances, assignments[i].shiftInstanceId);
        const right = instanceById(state.instances, assignments[j].shiftInstanceId);
        if (!left || !right || left.cancelled || right.cancelled) continue;
        const overlap = intervalsOverlap(
          instanceInterval(left.startDate, left.startTime, left.endTime),
          instanceInterval(right.startDate, right.startTime, right.endTime),
        );
        if (!overlap) continue;
        found.push({
          workerId,
          assignmentIds: [assignments[i].id, assignments[j].id],
          instanceIds: [left.id, right.id],
        });
      }
    }
  }

  return found;
}

export function doubleBookingsForWeek(
  state: RosterState,
  weekId: string,
): DoubleBooking[] {
  const weekIds = new Set(weekInstances(state, weekId).map((instance) => instance.id));
  const neighbourDates = [
    addCalendarDays(weekId, -1),
    addCalendarDays(weekDates(weekId)[6], 1),
  ];
  for (const instance of state.instances) {
    if (instance.cancelled) continue;
    if (neighbourDates.includes(instance.startDate)) {
      weekIds.add(instance.id);
    }
  }
  return doubleBookings(state).filter(
    (booking) =>
      weekIds.has(booking.instanceIds[0]) || weekIds.has(booking.instanceIds[1]),
  );
}

export function overstaffingForWeek(
  state: RosterState,
  weekId: string,
): Overstaffing[] {
  return weekInstances(state, weekId)
    .map((instance) => ({
      instanceId: instance.id,
      assigned: assignedCount(state.assignments, instance.id),
      required: instance.requiredHeadcount,
    }))
    .filter((item) => item.assigned > item.required);
}

export function plannedHoursForWeek(
  state: RosterState,
  weekId: string,
): PlannedHours[] {
  return state.workers.map((worker) => plannedHoursForWorker(state, worker.id, weekId));
}

export function plannedHoursForWorker(
  state: RosterState,
  workerId: string,
  weekId: string,
): PlannedHours {
  const assignedIds = new Set(
    state.assignments
      .filter((assignment) => assignment.workerId === workerId)
      .map((assignment) => assignment.shiftInstanceId),
  );
  const instances = weekInstances(state, weekId).filter((instance) =>
    assignedIds.has(instance.id),
  );
  const hours = instances.reduce(
    (sum, instance) => sum + instanceDurationHours(instance),
    0,
  );
  return { workerId, hours, shiftCount: instances.length };
}

export function searchWorkers(workers: Worker[], query: string): Worker[] {
  const needle = query.trim();
  const active = workers.filter((worker) => worker.active);
  if (!needle) return active;
  return active.filter((worker) => worker.displayName.includes(needle));
}

export type WeekStaffing = {
  required: number;
  assigned: number;
  shortages: number;
  fillPercent: number;
};

/** Staffing totals for one week, from real instances and assignments. */
export function weekStaffing(state: RosterState, weekId: string): WeekStaffing {
  const instances = weekInstances(state, weekId);
  const required = instances.reduce(
    (sum, instance) => sum + instance.requiredHeadcount,
    0,
  );
  const assigned = instances.reduce(
    (sum, instance) => sum + assignedCount(state.assignments, instance.id),
    0,
  );
  const shortages = instances.reduce((sum, instance) => {
    const gap = instance.requiredHeadcount - assignedCount(state.assignments, instance.id);
    return sum + Math.max(0, gap);
  }, 0);
  const fillPercent =
    required === 0 ? 0 : Math.round((assigned / required) * 1000) / 10;
  return { required, assigned, shortages, fillPercent };
}

export function deriveWeek(state: RosterState, weekId: string): WeekDerived {
  return {
    shortages: shortagesForWeek(state, weekId),
    missingTemplateShifts: missingTemplateShiftsForWeek(state, weekId),
    doubleBookings: doubleBookingsForWeek(state, weekId),
    overstaffing: overstaffingForWeek(state, weekId),
    undefinedHours: undefinedHoursSlots(state, weekId),
  };
}
