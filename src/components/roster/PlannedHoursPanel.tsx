"use client";

import { searchWorkers } from "@/lib/roster/derived";
import {
  PLANNED_HOURS_CONVENTION,
  WORKERS_PENDING_MESSAGE,
} from "@/lib/roster/constants";
import type { PlannedHours, Worker } from "@/lib/roster/types";

type PlannedHoursPanelProps = {
  workers: Worker[];
  query: string;
  plannedHours: PlannedHours[];
};

export function PlannedHoursPanel({
  workers,
  query,
  plannedHours,
}: PlannedHoursPanelProps) {
  const visible = searchWorkers(workers, query);

  return (
    <aside
      aria-label="שעות מתוכננות לעובדים"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <h2 className="text-sm font-bold text-slate-900">שעות מתוכננות</h2>
      <p className="mt-1 text-xs leading-5 text-slate-500">
        {PLANNED_HOURS_CONVENTION}
      </p>

      {workers.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-600">
          {WORKERS_PENDING_MESSAGE}. הפאנל יישאר ריק עד שתימסר רשימת העובדים.
        </p>
      ) : visible.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">לא נמצאו עובדים לחיפוש זה.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {visible.map((worker) => {
            const hours = plannedHours.find((item) => item.workerId === worker.id);
            return (
              <li
                key={worker.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm"
              >
                <span className="font-medium text-slate-800">{worker.displayName}</span>
                <span className="tabular-nums text-slate-500">
                  {hours?.hours ?? 0} ש׳ · {hours?.shiftCount ?? 0} משמרות
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
