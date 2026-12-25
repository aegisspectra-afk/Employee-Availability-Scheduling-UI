import {
  addCalendarDays,
  instanceInterval,
  intervalsOverlap,
  wallClockMinutes,
  weekdayOfDate,
} from "@/lib/roster/time";

export function shiftInterval(startDate: string, startTime: string, endTime: string) {
  return instanceInterval(startDate, startTime, endTime);
}

export function hoursBetween(aEnd: number, bStart: number): number {
  return (bStart - aEnd) / 60;
}

export function overlaps(
  a: { startDate: string; startTime: string; endTime: string },
  b: { startDate: string; startTime: string; endTime: string },
): boolean {
  return intervalsOverlap(shiftInterval(a.startDate, a.startTime, a.endTime), shiftInterval(b.startDate, b.startTime, b.endTime));
}

export function durationHours(startDate: string, startTime: string, endTime: string): number {
  const interval = shiftInterval(startDate, startTime, endTime);
  return (interval.end - interval.start) / 60;
}

export function isNightShift(startTime: string, endTime: string): boolean {
  const start = Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3));
  let end = Number(endTime.slice(0, 2)) * 60 + Number(endTime.slice(3));
  if (end <= start) end += 24 * 60;
  const nightStart = 22 * 60;
  const nightEnd = 30 * 60;
  const overlap = Math.max(0, Math.min(end, nightEnd) - Math.max(start, nightStart));
  const early = Math.max(0, Math.min(end, 6 * 60) - Math.max(start, 0));
  return overlap + early >= 120;
}

export function leaveOverlapsShift(
  leaveStart: string,
  leaveEnd: string,
  startDate: string,
  startTime: string,
  endTime: string,
): boolean {
  const shiftStart = `${startDate}T${startTime}:00`;
  const endDate = endTime <= startTime ? addCalendarDays(startDate, 1) : startDate;
  const shiftEnd = `${endDate}T${endTime}:00`;
  return leaveStart < shiftEnd && leaveEnd > shiftStart;
}

export function shiftEndDate(startDate: string, startTime: string, endTime: string): string {
  return endTime <= startTime ? addCalendarDays(startDate, 1) : startDate;
}

export function shiftCoversWeekday(
  startDate: string,
  startTime: string,
  endTime: string,
  weekday: number,
): boolean {
  if (weekdayOfDate(startDate) === weekday) return true;
  const endDate = shiftEndDate(startDate, startTime, endTime);
  return endDate !== startDate && weekdayOfDate(endDate) === weekday;
}

export function israelNow(): { date: string; time: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  const date = `${read("year")}-${read("month")}-${read("day")}`;
  const hour = read("hour") === "24" ? "00" : read("hour");
  const time = `${hour}:${read("minute")}`;
  return { date, time, minutes: wallMinutes(date, time) };
}

function wallMinutes(date: string, time: string): number {
  return wallClockMinutes(date, time);
}

export function shiftContainsNow(startDate: string, startTime: string, endTime: string): boolean {
  const now = israelNow();
  const interval = shiftInterval(startDate, startTime, endTime);
  return now.minutes >= interval.start && now.minutes < interval.end;
}

export function localDateTimeToMinutes(value: string): number | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value);
  if (!match) return null;
  return wallMinutes(match[1], match[2]);
}
