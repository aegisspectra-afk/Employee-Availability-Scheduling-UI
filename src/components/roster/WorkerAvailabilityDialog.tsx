"use client";

import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import {
  AVAILABILITY_LEGEND,
  availabilityMarkForCell,
  submissionFor,
} from "@/lib/roster/availability";
import { AVAILABILITY_NOT_SUBMITTED_MESSAGE } from "@/lib/roster/constants";
import type {
  AvailabilityCellRef,
  RosterState,
  ShiftType,
  Worker,
} from "@/lib/roster/types";
import { AvailabilityMarkIcon } from "./AvailabilityMarkIcon";
import { WorkerAvailabilityGrid } from "./WorkerAvailabilityGrid";

type WorkerAvailabilityDialogProps = {
  worker: Worker;
  weekId: string;
  state: RosterState;
  onClose: () => void;
  onSubmit: (available: AvailabilityCellRef[]) => string | null;
};

function cellKey(day: number, shift: ShiftType): string {
  return `${day}-${shift}`;
}

export function WorkerAvailabilityDialog({
  worker,
  weekId,
  state,
  onClose,
  onSubmit,
}: WorkerAvailabilityDialogProps) {
  const titleId = useId();
  const submission = submissionFor(
    state.availabilitySubmissions ?? [],
    worker.id,
    weekId,
  );
  const [draft, setDraft] = useState<Set<string>>(
    () =>
      new Set(
        (submission?.available ?? []).map((cell) => cellKey(cell.day, cell.shift)),
      ),
  );
  const [error, setError] = useState<string | null>(null);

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

  const toggle = (day: number, shift: ShiftType) => {
    const key = cellKey(day, shift);
    setDraft((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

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
        className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div>
            <h2 id={titleId} className="text-base font-bold text-slate-900">
              {worker.displayName}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {submission ? "הוגשה זמינות לשבוע זה" : AVAILABILITY_NOT_SUBMITTED_MESSAGE}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור חלון"
            className="rounded-lg p-1 text-slate-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <WorkerAvailabilityGrid
            workerName={worker.displayName}
            markFor={(day, shift) =>
              availabilityMarkForCell(state, worker.id, weekId, day, shift)
            }
            draftSelected={(day, shift) =>
              !submission && draft.has(cellKey(day, shift))
            }
            onToggle={toggle}
          />
          <div
            className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600"
            aria-label="מקרא זמינות"
          >
            {AVAILABILITY_LEGEND.map((item) => (
              <span key={item.mark} className="inline-flex items-center gap-1.5">
                <AvailabilityMarkIcon mark={item.mark} />
                {item.label}
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-4 py-3">
          {error && <p className="me-auto text-xs text-rose-700">{error}</p>}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
          >
            סגירה
          </button>
          <button
            type="button"
            onClick={() => {
              const available = [...draft].map((key) => {
                const [day, shift] = key.split("-") as [string, ShiftType];
                return { day: Number(day), shift };
              });
              const result = onSubmit(available);
              if (result) {
                setError(result);
                return;
              }
              onClose();
            }}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
          >
            הגשת זמינות
          </button>
        </div>
      </div>
    </div>
  );
}
