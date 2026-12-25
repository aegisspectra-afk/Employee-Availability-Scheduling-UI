"use client";

import { useEffect, useId } from "react";
import { X } from "lucide-react";
import type { AssignmentLogEntry } from "@/lib/roster/types";

type AssignmentLogDialogProps = {
  weekId: string;
  entries: AssignmentLogEntry[];
  onClose: () => void;
};

export function AssignmentLogDialog({
  weekId,
  entries,
  onClose,
}: AssignmentLogDialogProps) {
  const titleId = useId();
  const visible = entries
    .filter((entry) => entry.weekId === weekId)
    .slice()
    .reverse();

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
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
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
        className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <h2 id={titleId} className="text-base font-bold text-slate-900">
            יומן שיבוץ
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור חלון"
            className="rounded-lg p-1 text-slate-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {visible.length === 0 ? (
            <p className="text-sm text-slate-500">אין עדיין פעולות שיבוץ, מחיקה או פרסום בשבוע זה.</p>
          ) : (
            <ul className="space-y-2">
              {visible.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-lg border border-slate-100 px-3 py-2 text-sm text-slate-800"
                >
                  <p>{entry.summary}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {new Date(entry.at).toLocaleString("he-IL", {
                      timeZone: "Asia/Jerusalem",
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
