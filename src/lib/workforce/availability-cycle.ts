import type { ShiftType } from "./types";

export const AVAILABILITY_TIMEZONE = "Asia/Jerusalem";
export const AVAILABILITY_SHIFTS: ShiftType[] = ["morning", "afternoon", "night"];
export const AVAILABILITY_CELL_COUNT = 21;

export type AvailabilityCellStatus = "unset" | "available" | "unavailable";

export type AvailabilityCell = {
  workDate: string;
  shiftType: ShiftType;
  status: AvailabilityCellStatus;
};

type ZoneParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function zoneParts(date: Date): ZoneParts {
  const bag = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: AVAILABILITY_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: Number(bag.hour),
    minute: Number(bag.minute),
    second: Number(bag.second),
  };
}

export function jerusalemYmd(now: Date): string {
  const parts = zoneParts(now);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function addDaysYmd(ymd: string, days: number): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function weekdayOfYmd(ymd: string): number {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function sundayOf(ymd: string): string {
  return addDaysYmd(ymd, -weekdayOfYmd(ymd));
}

export function jerusalemLocalToUtc(ymd: string, hour: number, minute = 0): Date {
  const [year, month, day] = ymd.split("-").map(Number);
  let utc = Date.UTC(year, month - 1, day, hour, minute, 0);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const got = zoneParts(new Date(utc));
    const gotMs = Date.UTC(got.year, got.month - 1, got.day, got.hour, got.minute, got.second);
    const wantMs = Date.UTC(year, month - 1, day, hour, minute, 0);
    utc += wantMs - gotMs;
  }
  return new Date(utc);
}

export type SubmissionWindow = {
  weekStart: string;
  weekEnd: string;
  deadlineAt: string;
  opensAt: string;
  timezone: typeof AVAILABILITY_TIMEZONE;
  open: boolean;
  employeeEditable: boolean;
};

function windowForWeek(weekStart: string, now: Date, open: boolean): SubmissionWindow {
  const deadlineWednesday = addDaysYmd(weekStart, -4);
  const opensThursday = addDaysYmd(deadlineWednesday, 1);
  const deadline = jerusalemLocalToUtc(deadlineWednesday, 10, 0);
  return {
    weekStart,
    weekEnd: addDaysYmd(weekStart, 6),
    deadlineAt: deadline.toISOString(),
    opensAt: jerusalemLocalToUtc(opensThursday, 0, 0).toISOString(),
    timezone: AVAILABILITY_TIMEZONE,
    open,
    employeeEditable: open && now.getTime() < deadline.getTime(),
  };
}

/** The cycle employees submit now, or the cycle that just locked until Thursday. */
export function currentSubmissionWindow(now: Date = new Date()): SubmissionWindow {
  const sunday = sundayOf(jerusalemYmd(now));
  const deadline = jerusalemLocalToUtc(addDaysYmd(sunday, 3), 10, 0);
  const thursdayStart = jerusalemLocalToUtc(addDaysYmd(sunday, 4), 0, 0);
  if (now.getTime() < deadline.getTime()) {
    return windowForWeek(addDaysYmd(sunday, 7), now, true);
  }
  if (now.getTime() < thursdayStart.getTime()) {
    return windowForWeek(addDaysYmd(sunday, 7), now, false);
  }
  return windowForWeek(addDaysYmd(sunday, 14), now, true);
}

export function emptyCells(weekStart: string): AvailabilityCell[] {
  const cells: AvailabilityCell[] = [];
  for (let day = 0; day < 7; day += 1) {
    const workDate = addDaysYmd(weekStart, day);
    for (const shiftType of AVAILABILITY_SHIFTS) {
      cells.push({ workDate, shiftType, status: "unset" });
    }
  }
  return cells;
}

export function answeredCount(cells: AvailabilityCell[]): number {
  return cells.filter((cell) => cell.status === "available" || cell.status === "unavailable").length;
}

export function isComplete(cells: AvailabilityCell[]): boolean {
  return cells.length === AVAILABILITY_CELL_COUNT && answeredCount(cells) === AVAILABILITY_CELL_COUNT;
}

export function cycleDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDaysYmd(weekStart, index));
}
