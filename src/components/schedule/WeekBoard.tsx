"use client";

import { Car, Moon, Plus, Sun, Sunrise } from "lucide-react";
import { UNIT_NAME } from "@/lib/scheduling/constants";
import { format, isSameDay } from "date-fns";
import type { ShiftType } from "@/lib/types";
import { DAYS, SHIFTS } from "@/lib/constants";
import { getWeekDates, isWeekendDayIndex } from "@/lib/week-utils";
import { dateForDay } from "@/lib/scheduling/time";
import { getEmployeeById } from "@/lib/scheduling/demo-data";
import type {
  Assignment,
  FitResult,
  ShiftSlot,
} from "@/lib/scheduling/types";
import { EmployeeAvatar } from "./EmployeeAvatar";
import { LEVEL_STYLES, SHIFT_THEME } from "./status";

const SHIFT_ICONS: Record<ShiftType, typeof Sun> = {
  morning: Sunrise,
  afternoon: Sun,
  night: Moon,
};

type WeekBoardProps = {
  weekId: string;
  assignments: Assignment[];
  getAssignmentFit: (assignmentId: string) => FitResult | null;
  onSlotClick: (slot: ShiftSlot) => void;
  readOnly?: boolean;
  /** Day indexes (0 = Sunday) to display — lets the manager thin out the board. */
  visibleDays?: number[];
};

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function WeekBoard({
  weekId,
  assignments,
  getAssignmentFit,
  onSlotClick,
  readOnly = false,
  visibleDays = ALL_DAYS,
}: WeekBoardProps) {
  const days = visibleDays.map((i) => DAYS[i]);
  const dates = getWeekDates(weekId);
  const today = new Date();

  return (
    <section
      aria-label="לוח סידור עבודה שבועי"
      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
    >
      <div className="mb-2.5 flex items-center justify-center gap-2">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white"
          aria-hidden
        >
          <Car className="h-4 w-4" />
        </span>
        <h2 className="text-base font-bold text-slate-900">
          <span className="font-medium text-slate-500">ניידת: </span>
          {UNIT_NAME}
        </h2>
      </div>

      <div className="overflow-x-auto pb-1">
        <div
          role="grid"
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `4.75rem repeat(${days.length}, minmax(${days.length === 7 ? "7.75rem" : "0"}, 1fr))`,
            minWidth: days.length === 7 ? "58rem" : undefined,
          }}
        >
          <div
            role="columnheader"
            className="sticky right-0 z-10 flex items-center justify-center rounded-lg bg-white text-[11px] font-semibold text-slate-400"
          >
            משמרת
          </div>

          {days.map((day) => {
            const date = dates[day.index];
            const weekend = isWeekendDayIndex(day.index);
            const isToday = isSameDay(date, today);
            return (
              <div
                key={day.index}
                role="columnheader"
                className={[
                  "rounded-lg border px-2 py-1.5 text-center",
                  isToday
                    ? "border-blue-300 bg-blue-50 ring-1 ring-blue-200"
                    : weekend
                      ? "border-indigo-100 bg-indigo-50/60"
                      : "border-slate-200 bg-slate-50",
                ].join(" ")}
              >
                <p
                  className={[
                    "text-sm font-semibold",
                    isToday
                      ? "text-blue-800"
                      : weekend
                        ? "text-indigo-800"
                        : "text-slate-800",
                  ].join(" ")}
                >
                  {day.label}
                  {isToday && (
                    <span className="mr-1 text-[10px] font-medium text-blue-600">
                      · היום
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-slate-500">
                  {format(date, "d/M")}
                </p>
              </div>
            );
          })}

          {SHIFTS.map((shift) => {
            const theme = SHIFT_THEME[shift.type];
            const Icon = SHIFT_ICONS[shift.type];
            return (
              <div key={shift.type} className="contents" role="row">
                <div
                  role="rowheader"
                  className={[
                    "sticky right-0 z-10 flex flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-2 text-center",
                    theme.header,
                  ].join(" ")}
                >
                  <Icon className={["h-4 w-4", theme.text].join(" ")} aria-hidden />
                  <span className={["text-xs font-bold", theme.text].join(" ")}>
                    {shift.label}
                  </span>
                  <span
                    className={["text-[10px] tabular-nums", theme.sub].join(" ")}
                    dir="ltr"
                  >
                    {shift.time}
                  </span>
                </div>

                {days.map((day) => {
                  const slot: ShiftSlot = {
                    date: dateForDay(weekId, day.index),
                    shift: shift.type,
                  };
                  const assignment = assignments.find(
                    (a) => a.date === slot.date && a.shift === slot.shift,
                  );
                  const employee = assignment
                    ? getEmployeeById(assignment.employeeId)
                    : undefined;
                  const fit = assignment ? getAssignmentFit(assignment.id) : null;
                  const label = `${day.label} ${format(dates[day.index], "d/M")}, ${shift.label}`;

                  return (
                    <div key={`${day.index}-${shift.type}`} role="gridcell">
                      {assignment && employee ? (
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() => onSlotClick(slot)}
                          aria-label={`${label}: ${employee.name}. לחצו להחלפת סייר`}
                          title={fit && fit.level !== "green" ? fit.summary : undefined}
                          className={[
                            "group flex h-full min-h-[4.5rem] w-full flex-col justify-between gap-1 rounded-lg border bg-white p-2 text-right shadow-sm transition hover:border-blue-300 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:cursor-default disabled:hover:border-slate-200",
                            fit?.level === "red"
                              ? "border-rose-300"
                              : fit?.level === "orange"
                                ? "border-orange-300"
                                : "border-slate-200",
                          ].join(" ")}
                        >
                          <span className="flex items-center gap-1.5">
                            <EmployeeAvatar
                              id={employee.id}
                              name={employee.name}
                              size="sm"
                            />
                            <span className="truncate text-xs font-semibold text-slate-900">
                              {employee.name}
                            </span>
                          </span>
                          <span className="flex items-center justify-between gap-1">
                            <span
                              className="text-[11px] tabular-nums text-slate-500"
                              dir="ltr"
                            >
                              {shift.time}
                            </span>
                            {fit && fit.level !== "green" && (
                              <span
                                aria-label={fit.summary}
                                className={[
                                  "h-2 w-2 rounded-full",
                                  LEVEL_STYLES[fit.level].dot,
                                ].join(" ")}
                              />
                            )}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() => onSlotClick(slot)}
                          aria-label={`${label}: משמרת פנויה. לחצו לשיבוץ סייר`}
                          className="flex h-full min-h-[4.5rem] w-full flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed border-slate-300 bg-slate-50/50 text-slate-400 transition hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:cursor-default disabled:hover:border-slate-300 disabled:hover:bg-slate-50/50 disabled:hover:text-slate-400"
                        >
                          <Plus className="h-4 w-4" aria-hidden />
                          <span className="text-[11px] font-medium">פנוי</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
