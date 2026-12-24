import type { ShiftType } from "../types";

export const ROSTER_STORAGE_KEY = "g1-roster-v1";
export const ROSTER_STORAGE_VERSION = 1;
export const REQUIRED_HEADCOUNT = 1;
export const GAD5_UNIT_ID = "gad-5";
export const SATURDAY_WEEKDAY = 6;

export const WORKERS_PENDING_MESSAGE = "רשימת העובדים טרם נמסרה";
export const GAD5_SATURDAY_HOURS_MESSAGE = "שעות שבת טרם הוגדרו";
export const PLANNED_HOURS_CONVENTION =
  "שעות מתוכננות נספרות לפי יום תחילת המשמרת, גם אם המשמרת מסתיימת למחרת.";

export const SHIFT_TYPE_LABELS: Record<ShiftType, string> = {
  morning: "בוקר",
  afternoon: "צהריים",
  night: "לילה",
};

export const WEEKDAY_TOKENS = [
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
] as const;

export const SEED_UPDATED_AT = "2026-12-01T00:00:00.000Z";
