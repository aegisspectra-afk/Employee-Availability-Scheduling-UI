"use client";

import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import { SHIFT_TYPE_LABELS } from "@/lib/roster/constants";
import { assignedCount, searchWorkers } from "@/lib/roster/derived";
import { crossesMidnight } from "@/lib/roster/time";
import type {
  RosterState,
  ShiftAssignment,
  ShiftInstance,
  ShiftType,
} from "@/lib/roster/types";
import { ClockRange } from "./ClockRange";

type ShiftSidePanelProps = {
  state: RosterState;
  instance: ShiftInstance;
  onClose: () => void;
  onAssign: (workerId: string) => string | null;
  onRemove: (assignmentId: string) => string | null;
  onMove: (assignmentId: string) => void;
  onReplace: (assignmentId: string, workerId: string) => string | null;
  onSaveHours: (patch: {
    shiftType: ShiftType;
    startTime: string;
    endTime: string;
  }) => string | null;
  onSaveHeadcount: (requiredHeadcount: number) => string | null;
};

export function ShiftSidePanel({
  state,
  instance,
  onClose,
  onAssign,
  onRemove,
  onMove,
  onReplace,
  onSaveHours,
  onSaveHeadcount,
}: ShiftSidePanelProps) {
  const titleId = useId();
  const unitName =
    state.units.find((unit) => unit.id === instance.unitId)?.nameHe ?? instance.unitId;
  const assignments = state.assignments.filter(
    (assignment) => assignment.shiftInstanceId === instance.id,
  );
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [startTime, setStartTime] = useState(instance.startTime);
  const [endTime, setEndTime] = useState(instance.endTime);
  const [headcount, setHeadcount] = useState(String(instance.requiredHeadcount));
  const [replaceId, setReplaceId] = useState<string | null>(null);
  const workers = searchWorkers(state.workers, query);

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

  const run = (result: string | null) => {
    if (result) {
      setError(result);
      return false;
    }
    setError(null);
    return true;
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-start bg-slate-900/30">
      <button
        type="button"
        aria-label="סגור פרטי משמרת"
        className="absolute inset-0"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex h-full w-[min(100%,24rem)] flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div>
            <h2 id={titleId} className="text-base font-bold text-slate-900">
              {unitName} · {SHIFT_TYPE_LABELS[instance.shiftType]}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{instance.startDate}</p>
            <p className="mt-0.5 text-xs text-slate-600">
              <ClockRange startTime={instance.startTime} endTime={instance.endTime} />
              {crossesMidnight(instance.startTime, instance.endTime) ? " · חוצה חצות" : ""}
              {" · "}
              {assignedCount(state.assignments, instance.id)}/{instance.requiredHeadcount}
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

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          )}

          <section>
            <h3 className="text-xs font-bold text-slate-700">משובצים</h3>
            {assignments.length === 0 ? (
              <p className="mt-1 text-sm font-semibold text-orange-800">חסר שיבוץ</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {assignments.map((assignment: ShiftAssignment) => {
                  const name =
                    state.workers.find((worker) => worker.id === assignment.workerId)
                      ?.displayName ?? assignment.workerId;
                  return (
                    <li
                      key={assignment.id}
                      className="rounded-lg border border-slate-200 px-2 py-2"
                    >
                      <p className="text-sm font-semibold text-slate-900">{name}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => setReplaceId(assignment.id)}
                          className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold"
                        >
                          החלפה
                        </button>
                        <button
                          type="button"
                          onClick={() => onMove(assignment.id)}
                          className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold"
                        >
                          העברה
                        </button>
                        <button
                          type="button"
                          onClick={() => run(onRemove(assignment.id))}
                          className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold"
                        >
                          הסרה
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h3 className="text-xs font-bold text-slate-700">
              {replaceId ? "בחירת עובד להחלפה" : "הוספת עובד"}
            </h3>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="חיפוש עובד לפי שם"
              className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto">
              {workers.map((worker) => (
                <li key={worker.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (replaceId) {
                        if (run(onReplace(replaceId, worker.id))) setReplaceId(null);
                        return;
                      }
                      run(onAssign(worker.id));
                    }}
                    className="w-full rounded-lg border border-slate-100 px-2 py-1.5 text-right text-sm hover:border-blue-200"
                  >
                    {worker.displayName}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-bold text-slate-700">שעות ותקן</h3>
            <label className="block text-xs text-slate-600">
              התחלה
              <input
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              />
            </label>
            <label className="block text-xs text-slate-600">
              סיום
              <input
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                run(
                  onSaveHours({
                    shiftType: instance.shiftType,
                    startTime,
                    endTime,
                  }),
                )
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold"
            >
              שמירת שעות
            </button>
            <label className="block text-xs text-slate-600">
              תקן
              <input
                type="number"
                min={1}
                value={headcount}
                onChange={(event) => setHeadcount(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={() => run(onSaveHeadcount(Number(headcount)))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold"
            >
              שמירת תקן
            </button>
          </section>
        </div>
      </aside>
    </div>
  );
}
