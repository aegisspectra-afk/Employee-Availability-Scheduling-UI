"use client";

import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import {
  SPECIAL_DUTY_KINDS,
  SPECIAL_DUTY_LABELS,
} from "@/lib/roster/constants";
import type { SpecialDutyKind, SpecialShift } from "@/lib/roster/types";

export type SpecialShiftDialogValue = {
  kind: SpecialDutyKind;
  startDate: string;
  startTime: string;
  endTime: string;
};

type SpecialShiftDialogProps = {
  mode: "create" | "edit";
  defaultDate: string;
  defaultKind?: SpecialDutyKind;
  shift?: SpecialShift | null;
  onClose: () => void;
  onSave: (value: SpecialShiftDialogValue) => void;
  onCancelShift?: () => void;
};

export function SpecialShiftDialog({
  mode,
  defaultDate,
  defaultKind = "overlaps",
  shift,
  onClose,
  onSave,
  onCancelShift,
}: SpecialShiftDialogProps) {
  const titleId = useId();
  const [kind, setKind] = useState<SpecialDutyKind>(shift?.kind ?? defaultKind);
  const [startDate, setStartDate] = useState(shift?.startDate ?? defaultDate);
  const [startTime, setStartTime] = useState(shift?.startTime ?? "");
  const [endTime, setEndTime] = useState(shift?.endTime ?? "");
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="presentation"
    >
      <button
        type="button"
        aria-label="סגור"
        className="absolute inset-0 bg-slate-900/40"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-lg rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <h2 id={titleId} className="text-base font-bold text-slate-900">
            {mode === "create" ? "הגדרת משמרת" : "עריכת משמרת"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            aria-label="סגור חלון"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <form
          className="space-y-3 px-4 py-4"
          onSubmit={(event) => {
            event.preventDefault();
            onSave({
              kind,
              startDate,
              startTime: startTime.slice(0, 5),
              endTime: endTime.slice(0, 5),
            });
          }}
        >
          <p className="text-xs leading-5 text-slate-500">
            אין שעות התחלתיות לאזור זה. יש להזין תאריך ושעות במפורש.
          </p>
          <label className="block text-sm font-medium text-slate-700">
            סוג
            <select
              value={kind}
              disabled={mode === "edit"}
              onChange={(event) => setKind(event.target.value as SpecialDutyKind)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {SPECIAL_DUTY_KINDS.map((item) => (
                <option key={item} value={item}>
                  {SPECIAL_DUTY_LABELS[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            תאריך
            <input
              type="date"
              required
              value={startDate}
              disabled={mode === "edit"}
              onChange={(event) => setStartDate(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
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
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700"
                >
                  ביטול משמרת
                </button>
              )
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700"
              >
                סגירה
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white"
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
