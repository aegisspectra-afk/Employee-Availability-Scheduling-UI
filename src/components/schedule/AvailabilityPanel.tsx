"use client";

import { Check, Minus } from "lucide-react";
import { DAYS, SHIFTS } from "@/lib/constants";
import { getEntry } from "@/lib/availability-utils";
import type { PersistedState, SubmissionStatus } from "@/lib/types";
import {
  getEmployeeSubmissionStatus,
  getEmployeeWeekEntries,
} from "@/lib/scheduling/availability-source";
import { dayIndexOfDate, weekIdForDate } from "@/lib/scheduling/time";
import type { RosterEmployee, ShiftSlot } from "@/lib/scheduling/types";

const SUBMISSION_LABELS: Record<SubmissionStatus, string> = {
  submitted: "הוגשה",
  saved: "נשמרה כטיוטה — טרם הוגשה",
  draft: "טיוטה — טרם הוגשה",
};

type AvailabilityPanelProps = {
  state: PersistedState;
  employee: RosterEmployee;
  slot: ShiftSlot;
};

/**
 * What the employee actually submitted in the availability form for the week
 * of the slot: which shifts they marked available and which they did not.
 * The slot being scheduled is outlined.
 */
export function AvailabilityPanel({ state, employee, slot }: AvailabilityPanelProps) {
  const weekId = weekIdForDate(slot.date);
  const entries = getEmployeeWeekEntries(state, employee, weekId);
  const submission = getEmployeeSubmissionStatus(state, employee, weekId);
  const slotDay = dayIndexOfDate(slot.date);
  const availableCount = entries.filter((e) => e.status === "available").length;

  return (
    <div className="border-t border-slate-200/70 px-3 py-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-[11px] font-semibold text-slate-600">
          זמינות שהוגשה לשבוע זה
        </p>
        <p className="text-[11px] text-slate-500">
          {submission ? `הגשה: ${SUBMISSION_LABELS[submission]}` : "טרם נפתחה הגשה לשבוע זה"}
          {" · "}
          {availableCount === 0
            ? "לא סימן אף משמרת"
            : `סימן ${availableCount} משמרות`}
        </p>
      </div>

      <div
        role="table"
        aria-label={`זמינות ${employee.name}`}
        className="grid gap-1 text-center"
        style={{ gridTemplateColumns: "3.25rem repeat(7, minmax(0, 1fr))" }}
      >
        <div role="row" className="contents">
          <span role="columnheader" className="sr-only">
            משמרת
          </span>
          {DAYS.map((day) => (
            <span
              key={day.index}
              role="columnheader"
              className={[
                "text-[10px] font-semibold",
                day.index === slotDay ? "text-blue-700" : "text-slate-500",
              ].join(" ")}
            >
              {day.short}
            </span>
          ))}
        </div>
        {SHIFTS.map((shift) => (
          <div key={shift.type} role="row" className="contents">
            <span
              role="rowheader"
              className={[
                "self-center text-right text-[10px] font-medium",
                shift.type === slot.shift ? "text-blue-700" : "text-slate-500",
              ].join(" ")}
            >
              {shift.label}
            </span>
            {DAYS.map((day) => {
              const available =
                getEntry(entries, day.index, shift.type).status === "available";
              const isTarget = day.index === slotDay && shift.type === slot.shift;
              return (
                <span
                  key={day.index}
                  role="cell"
                  title={`${day.label} ${shift.label}: ${available ? "הגיש זמינות" : "לא הגיש זמינות"}`}
                  className={[
                    "flex h-7 items-center justify-center rounded-md border",
                    available
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-50 text-slate-300",
                    isTarget ? "ring-2 ring-blue-500 ring-offset-1" : "",
                  ].join(" ")}
                >
                  {available ? (
                    <Check className="h-3.5 w-3.5" aria-label="הגיש זמינות" />
                  ) : (
                    <Minus className="h-3.5 w-3.5" aria-label="לא הגיש זמינות" />
                  )}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Check className="h-3 w-3 text-emerald-600" aria-hidden /> הגיש זמינות
        </span>
        <span className="inline-flex items-center gap-1">
          <Minus className="h-3 w-3 text-slate-400" aria-hidden /> לא הגיש
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm ring-2 ring-blue-500" aria-hidden />
          המשמרת הנבחרת
        </span>
      </div>
    </div>
  );
}
