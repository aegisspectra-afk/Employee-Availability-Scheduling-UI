"use client";

import { useEffect, useId } from "react";

type ResetScheduleDialogProps = {
  weekLabel: string;
  onClose: () => void;
  onConfirm: () => void;
};

export function ResetScheduleDialog({
  weekLabel,
  onClose,
  onConfirm,
}: ResetScheduleDialogProps) {
  const titleId = useId();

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
        className="relative z-10 w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl"
      >
        <h2 id={titleId} className="text-base font-bold text-slate-900">
          איפוס סידור
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          האיפוס יחזיר את משמרות השבוע {weekLabel} לתבנית, וימחק שיבוצים מקומיים
          ומשמרות שהוגדרו באזור חפיפות, הדרכות ומטווחים. טופס הזמינות לא ישתנה.
        </p>
        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700"
          >
            ביטול
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white"
          >
            אישור איפוס
          </button>
        </div>
      </div>
    </div>
  );
}
