import type { ShiftType } from "../types";
import { CERTIFICATION_LABELS, SHIFT_REQUIRED_CERTS } from "./constants";
import {
  HOUR_MS,
  describeSlot,
  formatClock,
  formatHours,
  getSlotInterval,
  longestFreeGapMs,
  sameSlot,
  weekIdForDate,
  weekInterval,
  type Interval,
} from "./time";
import type {
  Assignment,
  ExternalAssignment,
  FitLevel,
  FitReason,
  FitResult,
  RosterEmployee,
  SchedulingRules,
  ShiftSlot,
} from "./types";

export type FitInput = {
  employee: RosterEmployee;
  slot: ShiftSlot;
  /** Internal assignments (any week). The slot's current occupant is ignored. */
  assignments: Assignment[];
  externalAssignments: ExternalAssignment[];
  rules: SchedulingRules;
  /** Did the employee submit availability for exactly this slot? */
  availableForSlot: boolean;
};

type Busy = Interval & {
  date: string;
  shift: ShiftType;
  label: string;
  unitLabel?: string;
};

function toBusy(
  item: ShiftSlot,
  unitLabel?: string,
): Busy {
  return {
    ...getSlotInterval(item.date, item.shift),
    date: item.date,
    shift: item.shift,
    label: describeSlot(item.date, item.shift),
    unitLabel,
  };
}

const hoursOf = (iv: Interval) => (iv.end - iv.start) / HOUR_MS;

/** Employee's already-committed hours in a calendar week (internal + external). */
export function sumWeekHours(busy: Busy[], weekId: string): number {
  return busy
    .filter((b) => weekIdForDate(b.date) === weekId)
    .reduce((sum, b) => sum + hoursOf(b), 0);
}

export function collectBusy(
  employeeId: string,
  assignments: Assignment[],
  externalAssignments: ExternalAssignment[],
  ignoreSlot?: ShiftSlot,
): Busy[] {
  const busy: Busy[] = [];
  for (const a of assignments) {
    if (a.employeeId !== employeeId) continue;
    if (ignoreSlot && sameSlot(a, ignoreSlot)) continue;
    busy.push(toBusy(a));
  }
  for (const x of externalAssignments) {
    if (x.employeeId !== employeeId) continue;
    busy.push(toBusy(x, x.unitLabel));
  }
  return busy;
}

export function getWeeklyTarget(
  employee: RosterEmployee,
  rules: SchedulingRules,
): number {
  return Math.min(employee.weeklyTargetHours ?? Infinity, rules.weeklyTargetHours);
}

/**
 * Central fit engine — the ONE place that decides whether an employee can
 * take a shift. Used for manual assignment, replacement, board badges and
 * the roster panel.
 *
 * Three separate facts go in: submitted availability, actual assignments,
 * and rule parameters. The output is the fit, never stored as availability.
 */
export function evaluateFit(input: FitInput): FitResult {
  const { employee, slot, assignments, externalAssignments, rules } = input;
  const cand = getSlotInterval(slot.date, slot.shift);
  const duration = hoursOf(cand);
  const mine = collectBusy(employee.id, assignments, externalAssignments, slot);
  const reasons: FitReason[] = [];

  // 1. Submitted availability --------------------------------------------
  if (input.availableForSlot) {
    reasons.push({
      code: "availability",
      severity: "ok",
      text: "העובד הגיש זמינות למשמרת זו",
    });
  } else {
    reasons.push({
      code: "availability",
      severity: "neutral",
      text: "העובד לא הגיש זמינות למשמרת זו",
    });
  }

  // 2 + 3. Overlap & rest between shifts ---------------------------------
  const overlaps: Busy[] = [];
  const restViolations: Array<{ busy: Busy; gapMs: number; before: boolean }> = [];
  let nearestGapMs = Infinity;

  for (const b of mine) {
    const overlapping = b.start < cand.end && cand.start < b.end;
    if (overlapping) {
      overlaps.push(b);
      continue;
    }
    const before = b.end <= cand.start;
    const gapMs = before ? cand.start - b.end : b.start - cand.end;
    nearestGapMs = Math.min(nearestGapMs, gapMs);
    if (rules.minRestHours > 0 && gapMs < rules.minRestHours * HOUR_MS) {
      restViolations.push({ busy: b, gapMs, before });
    }
  }

  if (overlaps.length === 0) {
    reasons.push({
      code: "overlap",
      severity: "ok",
      text: "אין משמרת אחרת החופפת לשעות המשמרת",
    });
  } else {
    for (const b of overlaps) {
      reasons.push({
        code: "overlap",
        severity: "blocker",
        text: b.unitLabel
          ? `כבר משובץ ב${b.unitLabel} במשמרת חופפת: ${b.label}`
          : `כבר משובץ במשמרת חופפת: ${b.label}`,
      });
    }
  }

  if (restViolations.length === 0) {
    reasons.push({
      code: "rest",
      severity: "ok",
      text:
        rules.minRestHours <= 0
          ? "בדיקת מרווח מנוחה כבויה"
          : nearestGapMs === Infinity
            ? `אין משמרות סמוכות — מרווח המנוחה תקין (נדרשות ${formatHours(rules.minRestHours)} שעות)`
            : `מרווח המנוחה הקצר ביותר: ${formatHours(nearestGapMs / HOUR_MS)} שעות (נדרשות ${formatHours(rules.minRestHours)})`,
    });
  } else {
    for (const v of restViolations) {
      const gapText =
        v.gapMs === 0 ? "ללא הפסקה" : `${formatHours(v.gapMs / HOUR_MS)} שעות בלבד`;
      reasons.push({
        code: "rest",
        severity: "blocker",
        text: v.before
          ? `זמן מנוחה לא מספק: ${gapText} בין ${v.busy.label} (מסתיימת ב־${formatClock(v.busy.end)}) לבין תחילת המשמרת הזו ב־${formatClock(cand.start)}. נדרשות לפחות ${formatHours(rules.minRestHours)} שעות.`
          : `זמן מנוחה לא מספק: ${gapText} בין סיום המשמרת הזו (${formatClock(cand.end)}) לבין ${v.busy.label} (מתחילה ב־${formatClock(v.busy.start)}). נדרשות לפחות ${formatHours(rules.minRestHours)} שעות.`,
      });
    }
  }

  // 4. Daily hours --------------------------------------------------------
  const dayHours =
    mine.filter((b) => b.date === slot.date).reduce((s, b) => s + hoursOf(b), 0) +
    duration;
  if (overlaps.length > 0) {
    // Overlap already explains it — a daily-hours total would double count.
  } else if (rules.maxDailyHours > 0 && dayHours > rules.maxDailyHours) {
    reasons.push({
      code: "daily-hours",
      severity: "blocker",
      text: `חריגה ממכסת השעות היומית: ${formatHours(dayHours)} שעות ביום ${describeSlot(slot.date, slot.shift).split(" · ")[0]} (מקסימום ${formatHours(rules.maxDailyHours)}).`,
    });
  } else {
    reasons.push({
      code: "daily-hours",
      severity: "ok",
      text: `היקף יומי תקין: ${formatHours(dayHours)} שעות (מקסימום ${formatHours(rules.maxDailyHours)})`,
    });
  }

  // 5. Weekly rest (36h consecutive) -------------------------------------
  const weekId = weekIdForDate(slot.date);
  const gapWeekMs = longestFreeGapMs([...mine, cand], weekInterval(weekId));
  if (rules.weeklyRestHours > 0 && gapWeekMs < rules.weeklyRestHours * HOUR_MS) {
    reasons.push({
      code: "weekly-rest",
      severity: "blocker",
      text: `לא תישמר מנוחה שבועית רצופה של ${formatHours(rules.weeklyRestHours)} שעות (הרצף הארוך ביותר: ${formatHours(gapWeekMs / HOUR_MS)} שעות).`,
    });
  } else {
    reasons.push({
      code: "weekly-rest",
      severity: "ok",
      text: `נשמרת מנוחה שבועית רצופה של ${formatHours(Math.floor(gapWeekMs / HOUR_MS))} שעות (נדרשות ${formatHours(rules.weeklyRestHours)})`,
    });
  }

  // 6. Weekly hours -------------------------------------------------------
  const before = sumWeekHours(mine, weekId);
  const after = before + duration;
  const target = getWeeklyTarget(employee, rules);

  if (rules.weeklyMaxHours > 0 && after > rules.weeklyMaxHours) {
    reasons.push({
      code: "weekly-hours",
      severity: "blocker",
      text: `חריגה מתקרת השעות השבועית: ${formatHours(after)} שעות (מקסימום ${formatHours(rules.weeklyMaxHours)}, כולל שעות נוספות).`,
    });
  } else if (after > target) {
    reasons.push({
      code: "weekly-hours",
      severity: "warning",
      text: `חורג מיעד השעות השבועי: ${formatHours(after)} מתוך ${formatHours(target)} שעות לאחר השיבוץ — נדרש אישור מנהל.`,
    });
  } else {
    reasons.push({
      code: "weekly-hours",
      severity: "ok",
      text: `היקף שעות שבועי לאחר השיבוץ: ${formatHours(after)} מתוך ${formatHours(target)} שעות`,
    });
  }

  // 7. Certifications -----------------------------------------------------
  const missing = SHIFT_REQUIRED_CERTS[slot.shift].filter(
    (c) => !employee.certifications.includes(c),
  );
  if (missing.length > 0) {
    reasons.push({
      code: "certification",
      // Not a hard requirement — the manager may still assign with explicit approval.
      severity: "warning",
      text: `העובד אינו מחזיק בהסמכה הנדרשת: ${missing.map((c) => CERTIFICATION_LABELS[c]).join(", ")} — נדרש אישור מנהל.`,
    });
  } else {
    reasons.push({
      code: "certification",
      severity: "ok",
      text: `מחזיק בכל ההסמכות הנדרשות (${SHIFT_REQUIRED_CERTS[slot.shift].map((c) => CERTIFICATION_LABELS[c]).join(", ")})`,
    });
  }

  // Verdict ---------------------------------------------------------------
  const blockers = reasons.filter((r) => r.severity === "blocker");
  const warnings = reasons.filter((r) => r.severity === "warning");

  let level: FitLevel;
  if (blockers.length > 0) level = "red";
  else if (!input.availableForSlot) level = "grey";
  else if (warnings.length > 0) level = "orange";
  else level = "green";

  const extra = blockers.length > 1 ? ` (+${blockers.length - 1} נוספות)` : "";
  const summary =
    level === "red"
      ? `${blockers[0].text}${extra}`
      : level === "grey"
        ? "לא הגיש זמינות למשמרת זו"
        : level === "orange"
          ? warnings[0].text
          : "זמין ומתאים — ללא מניעות או חריגות";

  return {
    level,
    reasons,
    summary,
    canAssign: level !== "red",
    needsApproval: level === "orange" || level === "grey",
    hours: { before, after, target },
  };
}
