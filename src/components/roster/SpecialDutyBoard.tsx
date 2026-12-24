"use client";

import {
  SPECIAL_DUTY_KINDS,
  SPECIAL_DUTY_LABELS,
  SPECIAL_HEADCOUNT_MESSAGE,
  WORKERS_PENDING_MESSAGE,
} from "@/lib/roster/constants";
import type { SpecialDutyKind, SpecialShift } from "@/lib/roster/types";
import { ClockRange } from "./ClockRange";

type SpecialDutyBoardProps = {
  shifts: SpecialShift[];
  visibleDates: string[];
  onDefine: (kind: SpecialDutyKind) => void;
  onEdit: (shift: SpecialShift) => void;
  onAddWorker: () => void;
};

export function SpecialDutyBoard({
  shifts,
  visibleDates,
  onDefine,
  onEdit,
  onAddWorker,
}: SpecialDutyBoardProps) {
  const visible = new Set(visibleDates);

  return (
    <section
      aria-label="חפיפות / הדרכות / מטווחים"
      className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="border-b border-slate-100 px-3 py-2">
        <h2 className="text-sm font-bold text-slate-900">חפיפות / הדרכות / מטווחים</h2>
        <p className="text-[11px] text-slate-500">
          אזור נפרד ממשמרות הסיור. אין שעות מוגדרות מראש.
        </p>
      </div>
      <div className="grid min-h-0 flex-1 gap-2 overflow-y-auto p-3 md:grid-cols-3">
        {SPECIAL_DUTY_KINDS.map((kind) => {
          const group = shifts
            .filter(
              (shift) =>
                shift.kind === kind &&
                !shift.cancelled &&
                visible.has(shift.startDate),
            )
            .slice()
            .sort(
              (a, b) =>
                a.startDate.localeCompare(b.startDate) ||
                a.startTime.localeCompare(b.startTime),
            );

          return (
            <div
              key={kind}
              className="flex min-h-0 flex-col rounded-xl border border-slate-200 bg-slate-50 p-2"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-800">
                  {SPECIAL_DUTY_LABELS[kind]}
                </h3>
                <button
                  type="button"
                  onClick={() => onDefine(kind)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                >
                  הגדרת משמרת
                </button>
              </div>
              {group.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 bg-white px-2 py-3 text-center text-[11px] text-slate-500">
                  אין משמרות מוגדרות
                </p>
              ) : (
                <ul className="space-y-2">
                  {group.map((shift) => (
                    <li
                      key={shift.id}
                      className="rounded-lg border border-slate-200 bg-white p-2"
                    >
                      <p className="text-[11px] text-slate-500">{shift.startDate}</p>
                      <p className="text-xs font-semibold text-slate-800">
                        <ClockRange startTime={shift.startTime} endTime={shift.endTime} />
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {SPECIAL_HEADCOUNT_MESSAGE}
                      </p>
                      <p className="text-[11px] text-amber-800">{WORKERS_PENDING_MESSAGE}</p>
                      <div className="mt-2 flex gap-1">
                        <button
                          type="button"
                          onClick={onAddWorker}
                          className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          הוספת עובד
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(shift)}
                          className="rounded-md px-2 py-1 text-[11px] font-semibold text-slate-600"
                        >
                          עריכה
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
