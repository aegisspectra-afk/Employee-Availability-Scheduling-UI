import { SHIFT_TYPE_LABELS } from "./constants";
import { assignedCount } from "./derived";
import {
  formatDurationHours,
  instanceDurationHours,
  weekdayOfDate,
} from "./time";
import { templateInstanceId, weekIdForStartDate } from "./week";
import type { RosterState, ShiftInstance, ShiftType } from "./types";

export type DayStructure = "three-eight" | "two-twelve";

export type StructureShiftPreview = {
  instanceId: string | null;
  shiftType: ShiftType;
  label: string;
  action: "keep" | "change" | "cancel" | "restore" | "create";
  startTime: string;
  endTime: string;
  hours: number;
  assignedNames: string[];
};

export type StructurePreview = {
  unitId: string;
  unitName: string;
  startDate: string;
  structure: DayStructure;
  shifts: StructureShiftPreview[];
  blockedNames: string[];
};

const TWELVE_HOUR_SHIFTS: Array<{
  shiftType: ShiftType;
  startTime: string;
  endTime: string;
}> = [
  { shiftType: "morning", startTime: "07:00", endTime: "19:00" },
  { shiftType: "night", startTime: "19:00", endTime: "07:00" },
];

export const STRUCTURE_ACTION_LABELS: Record<StructureShiftPreview["action"], string> = {
  keep: "ללא שינוי",
  change: "שינוי שעות",
  cancel: "מחיקה",
  restore: "החזרה",
  create: "יצירה",
};

function unitName(state: RosterState, unitId: string): string {
  return state.units.find((unit) => unit.id === unitId)?.nameHe ?? unitId;
}

function assignedNames(state: RosterState, instanceId: string): string[] {
  return state.assignments
    .filter((assignment) => assignment.shiftInstanceId === instanceId)
    .map(
      (assignment) =>
        state.workers.find((worker) => worker.id === assignment.workerId)
          ?.displayName ?? assignment.workerId,
    );
}

function activeOnDay(
  state: RosterState,
  unitId: string,
  startDate: string,
): ShiftInstance[] {
  return state.instances.filter(
    (instance) =>
      instance.unitId === unitId &&
      instance.startDate === startDate &&
      !instance.cancelled,
  );
}

function hoursOf(startDate: string, startTime: string, endTime: string): number {
  return instanceDurationHours({ startDate, startTime, endTime });
}

function primaryOfType(
  instances: ShiftInstance[],
  shiftType: ShiftType,
  preferredId: string | null,
): ShiftInstance | undefined {
  if (preferredId) {
    const preferred = instances.find((instance) => instance.id === preferredId);
    if (preferred) return preferred;
  }
  return instances.find((instance) => instance.shiftType === shiftType);
}

function previewRow(
  state: RosterState,
  instance: ShiftInstance | undefined,
  shiftType: ShiftType,
  action: StructureShiftPreview["action"],
  startTime: string,
  endTime: string,
  startDate: string,
): StructureShiftPreview {
  return {
    instanceId: instance?.id ?? null,
    shiftType,
    label: SHIFT_TYPE_LABELS[shiftType],
    action,
    startTime,
    endTime,
    hours: hoursOf(startDate, startTime, endTime),
    assignedNames: instance ? assignedNames(state, instance.id) : [],
  };
}

export function previewDayStructure(
  state: RosterState,
  unitId: string,
  startDate: string,
  structure: DayStructure,
): StructurePreview {
  const weekday = weekdayOfDate(startDate);
  const current = activeOnDay(state, unitId, startDate);
  const shifts: StructureShiftPreview[] = [];
  const keptIds = new Set<string>();

  if (structure === "two-twelve") {
    for (const target of TWELVE_HOUR_SHIFTS) {
      const template = state.templates.find(
        (item) =>
          item.active &&
          item.unitId === unitId &&
          item.weekday === weekday &&
          item.shiftType === target.shiftType,
      );
      const preferredId = template
        ? templateInstanceId(template.id, startDate)
        : null;
      const existing = primaryOfType(current, target.shiftType, preferredId);
      if (!existing) {
        const cancelled = state.instances.find(
          (instance) =>
            instance.unitId === unitId &&
            instance.startDate === startDate &&
            instance.shiftType === target.shiftType &&
            instance.cancelled &&
            (!preferredId || instance.id === preferredId),
        );
        shifts.push(
          previewRow(
            state,
            cancelled,
            target.shiftType,
            cancelled ? "restore" : "create",
            target.startTime,
            target.endTime,
            startDate,
          ),
        );
        continue;
      }
      keptIds.add(existing.id);
      const same =
        existing.startTime === target.startTime &&
        existing.endTime === target.endTime;
      shifts.push(
        previewRow(
          state,
          existing,
          target.shiftType,
          same ? "keep" : "change",
          target.startTime,
          target.endTime,
          startDate,
        ),
      );
    }
  } else {
    const templates = state.templates.filter(
      (template) =>
        template.active && template.unitId === unitId && template.weekday === weekday,
    );
    for (const template of templates) {
      const id = templateInstanceId(template.id, startDate);
      const existing = state.instances.find((instance) => instance.id === id);
      if (existing && !existing.cancelled) keptIds.add(existing.id);
      if (!existing || existing.cancelled) {
        shifts.push(
          previewRow(
            state,
            existing,
            template.shiftType,
            existing ? "restore" : "create",
            template.startTime,
            template.endTime,
            startDate,
          ),
        );
        continue;
      }
      keptIds.add(existing.id);
      const same =
        existing.startTime === template.startTime &&
        existing.endTime === template.endTime &&
        existing.shiftType === template.shiftType;
      shifts.push(
        previewRow(
          state,
          existing,
          template.shiftType,
          same ? "keep" : "change",
          template.startTime,
          template.endTime,
          startDate,
        ),
      );
    }
  }

  for (const instance of current) {
    if (keptIds.has(instance.id)) continue;
    shifts.push(
      previewRow(
        state,
        instance,
        instance.shiftType,
        "cancel",
        instance.startTime,
        instance.endTime,
        startDate,
      ),
    );
  }

  const blockedNames = [
    ...new Set(
      shifts
        .filter((shift) => shift.action === "cancel")
        .flatMap((shift) => shift.assignedNames),
    ),
  ];

  return {
    unitId,
    unitName: unitName(state, unitId),
    startDate,
    structure,
    shifts,
    blockedNames,
  };
}

export function formatShiftHours(
  instance: Pick<ShiftInstance, "startDate" | "startTime" | "endTime">,
): string {
  return formatDurationHours(instanceDurationHours(instance));
}

export function dayHasAssignments(
  state: RosterState,
  unitId: string,
  startDate: string,
): boolean {
  return activeOnDay(state, unitId, startDate).some(
    (instance) => assignedCount(state.assignments, instance.id) > 0,
  );
}

export { TWELVE_HOUR_SHIFTS, weekIdForStartDate };
