"use client";

import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import type { ShiftType } from "@/lib/types";
import { SHIFT_TYPE_LABELS } from "@/lib/roster/constants";
import { weekdayOfDate } from "@/lib/roster/time";
import type { ShiftInstance, ShiftTemplate } from "@/lib/roster/types";

export type ShiftDialogValue = {
  shiftType: ShiftType;
  startTime: string;
  endTime: string;
};

type ShiftDialogProps = {
  mode: "create" | "edit";
  unitName: string;
  startDate: string;
  unitId?: string;
  templates?: ShiftTemplate[];
  instance?: ShiftInstance | null;
  onClose: () => void;
  onSave: (value: ShiftDialogValue) => void;
  onCancelShift?: () => void;
};

const SHIFT_TYPES: ShiftType[] = ["morning", "afternoon", "night"];

function templateHours(
  templates: ShiftTemplate[] | undefined,
  unitId: string | undefined,
  startDate: string,
  shiftType: ShiftType,
): { startTime: string; endTime: string } | null {
  if (!templates || !unitId) return null;
  const weekday = weekdayOfDate(startDate);
  const match = templates.find(
    (template) =>
      template.active &&
      template.unitId === unitId &&
      template.weekday === weekday &&
      template.shiftType === shiftType,
  );
  return match ? { startTime: match.startTime, endTime: match.endTime } : null;
}

function initialCreateType(
  templates: ShiftTemplate[] | undefined,
  unitId: string | undefined,
  startDate: string,
): ShiftType {
  for (const shiftType of SHIFT_TYPES) {
    if (templateHours(templates, unitId, startDate, shiftType)) return shiftType;
  }
  return "morning";
}

export function ShiftDialog({
  mode,
  unitName,
  startDate,
  unitId,
  templates,
  instance,
  onClose,
  onSave,
  onCancelShift,
}: ShiftDialogProps) {
  const titleId = useId();
  const initialType = instance?.shiftType ?? initialCreateType(templates, unitId, startDate);
  const initialHours =
    instance ??
    templateHours(templates, unitId, startDate, initialType) ?? {
      startTime: "",
      endTime: "",
    };
  const [shiftType, setShiftType] = useState<ShiftType>(initialType);
  const [startTime, setStartTime] = useState(initialHours.startTime);
  const [endTime, setEndTime] = useState(initialHours.endTime);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const hoursUndefined =
    mode === "create" && !templateHours(templates, unitId, startDate, shiftType);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="presentation"
    >
      <button
        type="button"
        aria-label="סגור"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
          <div>
            <h2 id={titleId} className="text-base font-bold text-slate-900">
              {mode === "create" ? "הוספת משמרת" : "עריכת משמרת"}
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {unitName} · {startDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="סגור חלון"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          className="space-y-3 px-4 py-4 sm:px-5"
          onSubmit={(event) => {
            event.preventDefault();
            onSave({
              shiftType,
              startTime: startTime.slice(0, 5),
              endTime: endTime.slice(0, 5),
            });
          }}
        >
          <p className="text-xs text-slate-500">
            עריכה חלה על התאריך הזה בלבד ואינה משנה את תבנית המשמרת הקבועה.
          </p>
          {hoursUndefined && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              לשעה זו אין תבנית מוגדרת. יש להזין שעות במפורש — לא יומצאו שעות.
            </p>
          )}

          <label className="block text-sm font-medium text-slate-700">
            סוג משמרת
            <select
              value={shiftType}
              onChange={(event) => {
                const next = event.target.value as ShiftType;
                setShiftType(next);
                if (mode === "create") {
                  const hours = templateHours(templates, unitId, startDate, next);
                  setStartTime(hours?.startTime ?? "");
                  setEndTime(hours?.endTime ?? "");
                }
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {SHIFT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {SHIFT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium text-slate-700">
              שעת התחלה
              <input
                type="time"
                required
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              שעת סיום
              <input
                type="time"
                required
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <p className="text-xs text-slate-500">תקן כוח אדם: 1</p>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-between">
            {mode === "edit" && onCancelShift ? (
              confirmCancel ? (
                <button
                  type="button"
                  onClick={onCancelShift}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700"
                >
                  אישור ביטול המשמרת
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700"
                >
                  ביטול משמרת בתאריך זה
                </button>
              )
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700"
              >
                סגירה
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                שמירה
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
