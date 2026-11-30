import type { ShiftType } from "../types";
import type { CertificationId, FitLevel, SchedulingRules } from "./types";

export const UNIT_NAME = "שפלה 2";
export const SCHEDULE_TITLE = "סידור עבודה – G1 SmartShift";

/**
 * Defaults mirror the principles of the Hours of Work and Rest Law
 * (36h weekly rest, 42 regular weekly hours, 12h daily cap, 58h weekly cap
 * incl. overtime) plus an operational rest gap between shifts.
 * All values are editable in the UI — they are demo parameters only.
 */
export const DEFAULT_RULES: SchedulingRules = {
  minRestHours: 8,
  weeklyRestHours: 36,
  weeklyTargetHours: 42,
  weeklyMaxHours: 58,
  maxDailyHours: 12,
};

export const CERTIFICATION_LABELS: Record<CertificationId, string> = {
  patrol: "סייר מוסמך",
  weapon: "רישיון נשק",
};

/** Certifications required to staff each shift. */
export const SHIFT_REQUIRED_CERTS: Record<ShiftType, CertificationId[]> = {
  morning: ["patrol"],
  afternoon: ["patrol"],
  night: ["patrol", "weapon"],
};

export const FIT_LEVEL_LABELS: Record<FitLevel, string> = {
  green: "זמין ומתאים",
  orange: "דורש אישור מנהל",
  red: "לא כשיר לשיבוץ",
  grey: "לא הגיש זמינות",
};
