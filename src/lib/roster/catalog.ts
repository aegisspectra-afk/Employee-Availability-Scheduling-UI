import type { ShiftType } from "../types";
import {
  GAD5_UNIT_ID,
  REQUIRED_HEADCOUNT,
  SEED_UPDATED_AT,
  WEEKDAY_TOKENS,
} from "./constants";
import type { PatrolUnit, RosterState, ShiftTemplate } from "./types";
import { seedWorkers } from "./workers";

export const PATROL_UNITS: PatrolUnit[] = [
  { id: "shefela-2", nameHe: "שפלה 2", sortOrder: 1, active: true },
  { id: "shefela-3", nameHe: "שפלה 3", sortOrder: 2, active: true },
  { id: "tel-baruch-north", nameHe: "תל ברוך צפון", sortOrder: 3, active: true },
  { id: "tel-baruch-south", nameHe: "תל ברוך דרום", sortOrder: 4, active: true },
  { id: "gad-1", nameHe: "ג״ד 1", sortOrder: 5, active: true },
  { id: "gad-3", nameHe: "ג״ד 3", sortOrder: 6, active: true },
  { id: "gad-4", nameHe: "ג״ד 4", sortOrder: 7, active: true },
  { id: GAD5_UNIT_ID, nameHe: "ג״ד 5", sortOrder: 8, active: true },
  { id: "gad-6", nameHe: "ג״ד 6", sortOrder: 9, active: true },
];

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const SUN_TO_THU = [0, 1, 2, 3, 4];

type ShiftHours = Partial<Record<ShiftType, readonly [string, string]>>;

function templatesFor(
  unitId: string,
  hours: ShiftHours,
  weekdays: number[],
): ShiftTemplate[] {
  const templates: ShiftTemplate[] = [];
  for (const weekday of weekdays) {
    for (const shiftType of ["morning", "afternoon", "night"] as ShiftType[]) {
      const pair = hours[shiftType];
      if (!pair) continue;
      templates.push({
        id: `${unitId}-${WEEKDAY_TOKENS[weekday]}-${shiftType}`,
        unitId,
        weekday,
        shiftType,
        startTime: pair[0],
        endTime: pair[1],
        requiredHeadcount: REQUIRED_HEADCOUNT,
        active: true,
        updatedAt: SEED_UPDATED_AT,
      });
    }
  }
  return templates;
}

/** Only hours that were actually provided. */
export function seedTemplates(): ShiftTemplate[] {
  return [
    ...templatesFor(
      "shefela-2",
      {
        morning: ["05:00", "13:00"],
        afternoon: ["13:00", "21:00"],
        night: ["21:00", "05:00"],
      },
      ALL_WEEKDAYS,
    ),
    ...templatesFor(
      "shefela-3",
      {
        afternoon: ["15:00", "23:00"],
        night: ["23:00", "07:00"],
      },
      ALL_WEEKDAYS,
    ),
    ...templatesFor(
      "tel-baruch-north",
      {
        morning: ["05:00", "13:00"],
        afternoon: ["13:00", "21:00"],
        night: ["21:00", "05:00"],
      },
      ALL_WEEKDAYS,
    ),
    ...templatesFor(
      "tel-baruch-south",
      {
        morning: ["07:00", "15:00"],
        afternoon: ["15:00", "23:00"],
        night: ["23:00", "07:00"],
      },
      ALL_WEEKDAYS,
    ),
    ...templatesFor(
      "gad-1",
      {
        morning: ["05:00", "13:00"],
        afternoon: ["13:00", "21:00"],
        night: ["21:00", "05:00"],
      },
      ALL_WEEKDAYS,
    ),
    ...templatesFor(
      "gad-3",
      {
        morning: ["10:00", "18:00"],
        afternoon: ["18:00", "02:00"],
        night: ["02:00", "10:00"],
      },
      ALL_WEEKDAYS,
    ),
    ...templatesFor(
      "gad-4",
      {
        morning: ["05:00", "13:00"],
        afternoon: ["13:00", "21:00"],
        night: ["21:00", "05:00"],
      },
      ALL_WEEKDAYS,
    ),
    ...templatesFor(GAD5_UNIT_ID, { night: ["19:30", "03:30"] }, SUN_TO_THU),
    ...templatesFor(
      GAD5_UNIT_ID,
      {
        afternoon: ["11:30", "19:30"],
        night: ["19:30", "03:30"],
      },
      [5],
    ),
    ...templatesFor(
      GAD5_UNIT_ID,
      {
        morning: ["03:30", "11:30"],
        afternoon: ["11:30", "19:30"],
        night: ["19:30", "03:30"],
      },
      [6],
    ),
    ...templatesFor(
      "gad-6",
      {
        morning: ["10:00", "18:00"],
        afternoon: ["18:00", "02:00"],
        night: ["02:00", "10:00"],
      },
      ALL_WEEKDAYS,
    ),
  ];
}

export function createInitialRosterState(): RosterState {
  return {
    version: 1,
    units: PATROL_UNITS.map((unit) => ({ ...unit })),
    templates: seedTemplates(),
    instances: [],
    assignments: [],
    workers: seedWorkers(),
    generatedWeekIds: [],
    specialShifts: [],
    availabilitySubmissions: [],
    publishedWeekIds: [],
    assignmentLog: [],
  };
}

export function sortedActiveUnits(units: PatrolUnit[]): PatrolUnit[] {
  return units
    .filter((unit) => unit.active)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);
}
