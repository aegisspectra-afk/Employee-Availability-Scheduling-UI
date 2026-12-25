"use client";

import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import { SHIFT_TYPE_LABELS } from "@/lib/roster/constants";
import { assignedCount, searchWorkers } from "@/lib/roster/derived";
import type { RosterState, ShiftAssignment, ShiftInstance } from "@/lib/roster/types";
import { ClockRange } from "./ClockRange";

type AssignmentDialogProps = {
  mode: "add" | "move";
  state: RosterState;
  instance: ShiftInstance;
  assignment?: ShiftAssignment;
  onClose: () => void;
  onAssign: (workerId: string) => string | null | Promise<string | null>;
  onMove: (targetInstanceId: string) => string | null | Promise<string | null>;
};

export function AssignmentDialog({
  mode,
  state,
  instance,
  assignment,
  onClose,
  onAssign,
  onMove,
}: AssignmentDialogProps) {
  const titleId = useId();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const unitName =
    state.units.find((unit) => unit.id === instance.unitId)?.nameHe ?? instance.unitId;
  const workerName = assignment
    ? (state.workers.find((worker) => worker.id === assignment.workerId)?.displayName ??
      assignment.workerId)
    : null;
  const workers = searchWorkers(state.workers, query);
  const targetQuery = query.trim();
  const targets = state.instances
    .filter(
      (item) =>
        item.weekId === instance.weekId &&
        !item.cancelled &&
        item.id !== instance.id,
    )
    .filter((item) => {
      if (!targetQuery) return true;
      const targetUnit =
        state.units.find((unit) => unit.id === item.unitId)?.nameHe ?? item.unitId;
      return (
        targetUnit.includes(targetQuery) ||
        item.startDate.includes(targetQuery) ||
        SHIFT_TYPE_LABELS[item.shiftType].includes(targetQuery)
      );
    })
    .slice()
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) ||
        a.unitId.localeCompare(b.unitId) ||
        a.startTime.localeCompare(b.startTime),
    );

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
          <div>
            <h2 id={titleId} className="text-base font-bold text-slate-900">
              {mode === "add" ? "הוספת עובד" : "העברת עובד"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {unitName} · {instance.startDate} · {SHIFT_TYPE_LABELS[instance.shiftType]}
            </p>
            {workerName && (
              <p className="mt-0.5 text-sm font-semibold text-slate-800">{workerName}</p>
            )}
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

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {error && (
            <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          )}

          {mode === "add" ? (
            <>
              <label className="mb-3 block">
                <span className="sr-only">חיפוש עובד לפי שם</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="חיפוש עובד לפי שם"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <ul className="space-y-2">
                {workers.map((worker) => (
                  <li key={worker.id}>
                    <button
                      type="button"
                      onClick={() => {
                        void Promise.resolve(onAssign(worker.id)).then((result) => {
                          if (result) {
                            setError(result);
                            return;
                          }
                          onClose();
                        });
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-right text-sm font-medium text-slate-800 hover:border-blue-200"
                    >
                      {worker.displayName}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <label className="mb-3 block">
                <span className="sr-only">חיפוש משמרת</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="חיפוש משמרת לפי יחידה, תאריך או סוג"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <ul className="space-y-2">
              {targets.map((target) => {
                const targetUnit =
                  state.units.find((unit) => unit.id === target.unitId)?.nameHe ??
                  target.unitId;
                const assigned = assignedCount(state.assignments, target.id);
                return (
                  <li key={target.id}>
                    <button
                      type="button"
                      onClick={() => {
                        void Promise.resolve(onMove(target.id)).then((result) => {
                        if (result) {
                          setError(result);
                          return;
                        }
                        onClose();
                        });
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-right hover:border-blue-200"
                    >
                      <span className="block text-sm font-semibold text-slate-800">
                        {targetUnit} · {SHIFT_TYPE_LABELS[target.shiftType]}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {target.startDate} ·{" "}
                        <ClockRange startTime={target.startTime} endTime={target.endTime} /> ·{" "}
                        {assigned}/{target.requiredHeadcount}
                      </span>
                    </button>
                  </li>
                );
              })}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
