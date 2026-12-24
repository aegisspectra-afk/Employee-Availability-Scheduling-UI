import { format } from "date-fns";
import { getWeekDates, getWeekId, parseWeekId } from "../week-utils";
import { REQUIRED_HEADCOUNT } from "./constants";
import { weekdayOfDate } from "./time";
import type {
  RosterState,
  ShiftInstance,
  ShiftTemplate,
} from "./types";

export function weekDates(weekId: string): string[] {
  return getWeekDates(weekId).map((date) => format(date, "yyyy-MM-dd"));
}

export function weekIdForStartDate(startDate: string): string {
  return getWeekId(parseWeekId(startDate));
}

export function templateInstanceId(templateId: string, startDate: string): string {
  return `${templateId}@${startDate}`;
}

export function instanceFromTemplate(
  template: ShiftTemplate,
  startDate: string,
  weekId: string,
  now: string,
): ShiftInstance {
  return {
    id: templateInstanceId(template.id, startDate),
    unitId: template.unitId,
    startDate,
    weekId,
    templateId: template.id,
    shiftType: template.shiftType,
    startTime: template.startTime,
    endTime: template.endTime,
    requiredHeadcount: template.requiredHeadcount,
    source: "template",
    cancelled: false,
    createdAt: now,
    updatedAt: now,
  };
}

function existingInstanceIds(state: RosterState): Set<string> {
  return new Set(state.instances.map((instance) => instance.id));
}

function instancesForWeekFromTemplates(
  state: RosterState,
  weekId: string,
  now: string,
  skipExisting: boolean,
): ShiftInstance[] {
  const dates = weekDates(weekId);
  const existing = skipExisting ? existingInstanceIds(state) : new Set<string>();
  const created: ShiftInstance[] = [];

  for (const startDate of dates) {
    const weekday = weekdayOfDate(startDate);
    for (const template of state.templates) {
      if (!template.active || template.weekday !== weekday) continue;
      const id = templateInstanceId(template.id, startDate);
      if (existing.has(id)) continue;
      created.push(instanceFromTemplate(template, startDate, weekId, now));
      existing.add(id);
    }
  }

  return created;
}

/**
 * Opens a week that has not been built yet: copy active templates into empty
 * dated instances. Reopening the same week is a no-op and does not restore
 * cancelled instances.
 */
export function generateWeek(
  state: RosterState,
  weekId: string,
  now: string = new Date().toISOString(),
): RosterState {
  if (state.generatedWeekIds.includes(weekId)) return state;

  const created = instancesForWeekFromTemplates(state, weekId, now, true);
  return {
    ...state,
    instances: [...state.instances, ...created],
    generatedWeekIds: [...state.generatedWeekIds, weekId],
  };
}

/**
 * Explicit user action: add instances for active templates that are missing
 * from an already-built week. Does not rewrite existing instance hours and
 * does not restore cancelled template instances.
 */
export function applyTemplatesToGeneratedWeek(
  state: RosterState,
  weekId: string,
  now: string = new Date().toISOString(),
): RosterState {
  if (!state.generatedWeekIds.includes(weekId)) {
    return generateWeek(state, weekId, now);
  }

  const created = instancesForWeekFromTemplates(state, weekId, now, true);
  if (created.length === 0) return state;
  return {
    ...state,
    instances: [...state.instances, ...created],
  };
}

export function defaultManualHeadcount(): number {
  return REQUIRED_HEADCOUNT;
}
