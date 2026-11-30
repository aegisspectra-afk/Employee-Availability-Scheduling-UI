import { addDays, format, parseISO } from "date-fns";
import type { ShiftType } from "../types";
import { DAYS, SHIFTS } from "../constants";
import { getWeekId, parseWeekId } from "../week-utils";
import type { ShiftSlot } from "./types";

export const HOUR_MS = 3_600_000;

/** [start, end) in wall-clock milliseconds (UTC math — no DST surprises). */
export type Interval = { start: number; end: number };

function dateToUtcMs(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function getShiftDef(shift: ShiftType) {
  const def = SHIFTS.find((s) => s.type === shift);
  if (!def) throw new Error(`Unknown shift: ${shift}`);
  return def;
}

export function getSlotInterval(date: string, shift: ShiftType): Interval {
  const def = getShiftDef(shift);
  const start = dateToUtcMs(date) + def.startHour * HOUR_MS;
  return { start, end: start + def.durationHours * HOUR_MS };
}

export function slotKey(slot: ShiftSlot): string {
  return `${slot.date}|${slot.shift}`;
}

export function sameSlot(a: ShiftSlot, b: ShiftSlot): boolean {
  return a.date === b.date && a.shift === b.shift;
}

export function weekIdForDate(date: string): string {
  return getWeekId(parseISO(date));
}

export function dayIndexOfDate(date: string): number {
  return parseISO(date).getDay();
}

export function dateForDay(weekId: string, dayIndex: number): string {
  return format(addDays(parseWeekId(weekId), dayIndex), "yyyy-MM-dd");
}

export function weekInterval(weekId: string): Interval {
  const start = dateToUtcMs(weekId);
  return { start, end: start + 7 * 24 * HOUR_MS };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatClock(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function formatHours(hours: number): string {
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
}

/** "שלישי 1/12 · לילה" */
export function describeSlot(date: string, shift: ShiftType): string {
  const day = DAYS[dayIndexOfDate(date)].label;
  return `${day} ${format(parseISO(date), "d/M")} · ${getShiftDef(shift).label}`;
}

export function describeSlotWithTime(slot: ShiftSlot): string {
  return `${describeSlot(slot.date, slot.shift)} (${getShiftDef(slot.shift).time})`;
}

/** Longest continuous free gap inside `window`, given busy intervals. */
export function longestFreeGapMs(busy: Interval[], window: Interval): number {
  const clipped = busy
    .map((b) => ({
      start: Math.max(b.start, window.start),
      end: Math.min(b.end, window.end),
    }))
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start);

  let cursor = window.start;
  let best = 0;
  for (const b of clipped) {
    best = Math.max(best, b.start - cursor);
    cursor = Math.max(cursor, b.end);
  }
  return Math.max(best, window.end - cursor);
}
