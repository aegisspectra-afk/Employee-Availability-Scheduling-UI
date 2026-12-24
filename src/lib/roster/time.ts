import { addDays, format, parseISO } from "date-fns";
import type { ClockInterval, ShiftInstance } from "./types";

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isClockTime(value: string): boolean {
  return TIME_RE.test(value);
}

export function parseClockMinutes(time: string): number {
  const match = TIME_RE.exec(time);
  if (!match) {
    throw new Error(`Invalid clock time: ${time}`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Wall-clock minutes from a fixed UTC epoch. Independent of local DST. */
export function wallClockMinutes(date: string, time: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const minutes = parseClockMinutes(time);
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return Date.UTC(year, month - 1, day, hours, mins) / 60_000;
}

export function addCalendarDays(date: string, days: number): string {
  return format(addDays(parseISO(date), days), "yyyy-MM-dd");
}

export function weekdayOfDate(date: string): number {
  return parseISO(date).getDay();
}

/** End clock is on the next calendar day when it is not later than start. */
export function crossesMidnight(startTime: string, endTime: string): boolean {
  return parseClockMinutes(endTime) <= parseClockMinutes(startTime);
}

export function instanceInterval(
  startDate: string,
  startTime: string,
  endTime: string,
): ClockInterval {
  const start = wallClockMinutes(startDate, startTime);
  const endDate = crossesMidnight(startTime, endTime)
    ? addCalendarDays(startDate, 1)
    : startDate;
  return { start, end: wallClockMinutes(endDate, endTime) };
}

export function instanceDurationMinutes(instance: Pick<
  ShiftInstance,
  "startDate" | "startTime" | "endTime"
>): number {
  const interval = instanceInterval(
    instance.startDate,
    instance.startTime,
    instance.endTime,
  );
  return interval.end - interval.start;
}

export function instanceDurationHours(
  instance: Pick<ShiftInstance, "startDate" | "startTime" | "endTime">,
): number {
  return instanceDurationMinutes(instance) / 60;
}

/** Half-open overlap: touching endpoints are not an overlap. */
export function intervalsOverlap(a: ClockInterval, b: ClockInterval): boolean {
  return a.start < b.end && b.start < a.end;
}

export function formatClockRange(startTime: string, endTime: string): string {
  return `${startTime}–${endTime}`;
}

export function formatDurationHours(hours: number): string {
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
}
