import { addCalendarDays, instanceInterval, intervalsOverlap } from "@/lib/roster/time";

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
