"use client";

import { Moon, Sun, Sunrise } from "lucide-react";
import type { ShiftType } from "@/lib/types";
import { SHIFT_TYPE_LABELS } from "@/lib/roster/constants";
import { assignedCount } from "@/lib/roster/derived";
import type { RosterState, ShiftInstance, Worker } from "@/lib/roster/types";
import { SHIFT_THEME } from "@/components/schedule/status";
import { ClockRange } from "./ClockRange";

const SHIFT_ICONS: Record<ShiftType, typeof Sun> = {
  morning: Sunrise,
  afternoon: Sun,
  night: Moon,
};

type ShiftSlotCardProps = {
  instance: ShiftInstance;
  state: RosterState;
  shortage: boolean;
  conflict: boolean;
  onEdit: (instance: ShiftInstance) => void;
  onAddWorker: (instance: ShiftInstance) => void;
  onMove: (assignmentId: string) => void;
  onRemove: (assignmentId: string) => void;
};

function workerName(workers: Worker[], workerId: string): string {
  return workers.find((worker) => worker.id === workerId)?.displayName ?? workerId;
}

export function ShiftSlotCard({
  instance,
  state,
  shortage,
  conflict,
  onEdit,
  onAddWorker,
  onMove,
  onRemove,
}: ShiftSlotCardProps) {
  const theme = SHIFT_THEME[instance.shiftType];
  const Icon = SHIFT_ICONS[instance.shiftType];
  const assigned = assignedCount(state.assignments, instance.id);
  const full = assigned >= instance.requiredHeadcount;
  const assignments = state.assignments.filter(
    (assignment) => assignment.shiftInstanceId === instance.id,
  );

  return (
    <article
      id={`shift-${instance.id}`}
      className={[
        "min-w-0 rounded-lg border p-1.5 sm:p-2",
        theme.header,
        shortage ? "border-orange-500 ring-1 ring-orange-300" : "",
        full ? "border-emerald-500 ring-1 ring-emerald-200" : "",
        conflict ? "border-rose-500 ring-1 ring-rose-300" : "",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-1">
        <p className={`flex min-w-0 items-center gap-1 text-[10px] font-bold sm:text-[11px] ${theme.text}`}>
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="truncate">{SHIFT_TYPE_LABELS[instance.shiftType]}</span>
        </p>
        <span
          className={[
            "rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
            shortage ? "bg-orange-600 text-white" : "bg-emerald-700 text-white",
          ].join(" ")}
        >
          {assigned}/{instance.requiredHeadcount}
        </span>
      </div>
      <p className={`mt-0.5 text-[10px] sm:text-[11px] ${theme.sub}`}>
        <ClockRange
          startTime={instance.startTime}
          endTime={instance.endTime}
          className="max-w-full flex-wrap"
        />
      </p>
      <p
        className={[
          "mt-1 text-[11px] font-semibold",
          shortage ? "text-orange-800" : "text-emerald-800",
        ].join(" ")}
      >
        {shortage ? "חסר שיבוץ" : "משמרת מלאה"}
      </p>
      {conflict && (
        <p className="mt-1 text-[11px] font-semibold text-rose-700">התנגשות שיבוץ</p>
      )}
      {assignments.map((assignment) => (
        <div
          key={assignment.id}
          className="mt-1 rounded-md border border-white/80 bg-white/80 px-1.5 py-1"
        >
          <p className="text-[11px] font-semibold text-slate-800">
            {workerName(state.workers, assignment.workerId)}
          </p>
          <p className="text-[10px] text-slate-500">
            <ClockRange startTime={instance.startTime} endTime={instance.endTime} />
          </p>
          <div className="mt-1 flex gap-1">
            <button
              type="button"
              onClick={() => onEdit(instance)}
              className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
            >
              עריכה
            </button>
            <button
              type="button"
              onClick={() => onMove(assignment.id)}
              className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
            >
              העברה
            </button>
            <button
              type="button"
              onClick={() => onRemove(assignment.id)}
              className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
            >
              הסרה
            </button>
          </div>
        </div>
      ))}
      <div className="mt-2 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => onAddWorker(instance)}
          className="w-full rounded-md bg-white/90 px-1 py-1 text-[10px] font-semibold leading-4 text-slate-800 sm:text-[11px]"
        >
          הוספת עובד
        </button>
        <button
          type="button"
          onClick={() => onEdit(instance)}
          className="w-full rounded-md px-1 py-1 text-[10px] font-semibold leading-4 text-slate-600 sm:text-[11px]"
        >
          עריכת משמרת
        </button>
      </div>
    </article>
  );
}
