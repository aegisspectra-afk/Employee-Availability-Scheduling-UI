import type { ShiftType } from "../types";

export type { ShiftType };

export type PatrolUnit = {
  id: string;
  nameHe: string;
  sortOrder: number;
  active: boolean;
};

export type ShiftTemplate = {
  id: string;
  unitId: string;
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
  shiftType: ShiftType;
  startTime: string;
  endTime: string;
  requiredHeadcount: number;
  active: boolean;
  updatedAt: string;
};

export type ShiftInstanceSource = "template" | "manual";

export type ShiftInstance = {
  id: string;
  unitId: string;
  /** Shift start date, even when the shift ends the next calendar day. */
  startDate: string;
  weekId: string;
  templateId: string | null;
  shiftType: ShiftType;
  startTime: string;
  endTime: string;
  requiredHeadcount: number;
  source: ShiftInstanceSource;
  cancelled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ShiftAssignment = {
  id: string;
  shiftInstanceId: string;
  workerId: string;
  assignedAt: string;
};

/** Placeholder until the real employee list arrives. Seed stays empty. */
export type Worker = {
  id: string;
  displayName: string;
  active: boolean;
};

export type SpecialDutyKind = "overlaps" | "training" | "ranges";

/** User-defined only. No seed hours and no default headcount. */
export type SpecialShift = {
  id: string;
  kind: SpecialDutyKind;
  startDate: string;
  weekId: string;
  startTime: string;
  endTime: string;
  cancelled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type RosterState = {
  version: number;
  units: PatrolUnit[];
  templates: ShiftTemplate[];
  instances: ShiftInstance[];
  assignments: ShiftAssignment[];
  workers: Worker[];
  generatedWeekIds: string[];
  specialShifts: SpecialShift[];
};

export type ClockInterval = {
  start: number;
  end: number;
};

export type Shortage = {
  instanceId: string;
  unitId: string;
  startDate: string;
  assigned: number;
  required: number;
};

export type MissingTemplateShift = {
  templateId: string;
  unitId: string;
  startDate: string;
  shiftType: ShiftType;
};

export type DoubleBooking = {
  workerId: string;
  assignmentIds: [string, string];
  instanceIds: [string, string];
};

export type Overstaffing = {
  instanceId: string;
  assigned: number;
  required: number;
};

export type PlannedHours = {
  workerId: string;
  hours: number;
  shiftCount: number;
};

export type WeekDerived = {
  shortages: Shortage[];
  missingTemplateShifts: MissingTemplateShift[];
  doubleBookings: DoubleBooking[];
  overstaffing: Overstaffing[];
  undefinedHours: Array<{ unitId: string; startDate: string }>;
};
