"use client";

import { useEffect, useId } from "react";
import { Ban, X } from "lucide-react";
import { WORKERS_PENDING_MESSAGE } from "@/lib/roster/constants";

type BlockedAssignmentDialogProps = {
  actionLabel: string;
  onClose: () => void;
};

export function BlockedAssignmentDialog({
  actionLabel,
  onClose,
}: BlockedAssignmentDialogProps) {
  const titleId = useId();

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
        className="relative z-10 w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-base font-bold text-slate-900">
            {actionLabel}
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
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>{WORKERS_PENDING_MESSAGE}. לא ניתן לשבץ, להעביר או להסיר עובדים עד שהרשימה תימסר.</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
        >
          הבנתי
        </button>
      </div>
    </div>
  );
}
