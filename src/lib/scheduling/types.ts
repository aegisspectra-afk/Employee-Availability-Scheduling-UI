import type { ShiftType } from "../types";

export type CertificationId = "patrol" | "weapon";

/** Static roster record (would come from an HR system / API in production). */
export type RosterEmployee = {
  id: string;
  name: string;
  role: string;
  certifications: CertificationId[];
  /** Contract weekly hours. Falls back to the global rule when omitted. */
  weeklyTargetHours?: number;
  /** The employee who fills the availability form in this demo. */
  usesAvailabilityForm?: boolean;
};

export type ShiftSlot = {
  /** yyyy-MM-dd (shift start date) */
  date: string;
  shift: ShiftType;
};

/** Actual assignment on the G1 SmartShift board (one employee per slot). */
export type Assignment = ShiftSlot & {
  id: string;
  employeeId: string;
};

/** Assignment in another unit — blocks the employee but is not shown on the board. */
export type ExternalAssignment = ShiftSlot & {
  id: string;
  employeeId: string;
  unitLabel: string;
};

/** Configurable labor / rest parameters (demo values, editable in the UI). */
export type SchedulingRules = {
  /** Minimum rest between two shifts, in hours. 0 disables the check. */
  minRestHours: number;
  /** Required consecutive weekly rest, in hours (law: 36). 0 disables. */
  weeklyRestHours: number;
  /** Regular weekly hours — above this requires manager approval. */
  weeklyTargetHours: number;
  /** Absolute weekly cap incl. overtime — above this is blocked. */
  weeklyMaxHours: number;
  /** Absolute daily cap incl. overtime — above this is blocked. */
  maxDailyHours: number;
};

export type SchedulingState = {
  /** Week the demo schedule was seeded for. */
  seedWeekId: string;
  assignments: Assignment[];
  rules: SchedulingRules;
};

export type FitLevel = "green" | "orange" | "red" | "grey";

export type ReasonSeverity = "ok" | "neutral" | "warning" | "blocker";

export type ReasonCode =
  | "availability"
  | "overlap"
  | "rest"
  | "daily-hours"
  | "weekly-rest"
  | "weekly-hours"
  | "certification";

export type FitReason = {
  code: ReasonCode;
  severity: ReasonSeverity;
  text: string;
};

export type FitResult = {
  level: FitLevel;
  reasons: FitReason[];
  /** Primary one-line explanation shown next to the badge. */
  summary: string;
  /** False when a hard blocker exists (red). */
  canAssign: boolean;
  /** True for orange / grey — manager must explicitly approve. */
  needsApproval: boolean;
  hours: {
    before: number;
    after: number;
    target: number;
  };
};
