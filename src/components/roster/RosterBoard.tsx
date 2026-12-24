"use client";

import { format, isSameDay } from "date-fns";
import { Moon, Plus, Sun, Sunrise } from "lucide-react";
import type { ShiftType } from "@/lib/types";
import { DAYS } from "@/lib/constants";
import { formatDayHeader, getWeekDates, isWeekendDayIndex } from "@/lib/week-utils";
import {
  GAD5_SATURDAY_HOURS_MESSAGE,
  GAD5_UNIT_ID,
  SHIFT_TYPE_LABELS,
} from "@/lib/roster/constants";
import { assignedCount } from "@/lib/roster/derived";
import { formatClockRange, weekdayOfDate } from "@/lib/roster/time";
import { sortedActiveUnits } from "@/lib/roster/catalog";
import type {
  RosterState,
  ShiftInstance,
  WeekDerived,
  Worker,
} from "@/lib/roster/types";
import { SHIFT_THEME } from "@/components/schedule/status";

const SHIFT_ICONS: Record<ShiftType, typeof Sun> = {
  morning: Sunrise,
  afternoon: Sun,
  night: Moon,
};

const SHIFT_ORDER: Record<ShiftType, number> = {
  morning: 0,
  afternoon: 1,
  night: 2,
};

type RosterBoardProps = {
  weekId: string;
  state: RosterState;
  derived: WeekDerived;
  visibleDays: number[];
  onCreate: (unitId: string, startDate: string) => void;
  onEdit: (instance: ShiftInstance) => void;
  onAssignAction: (action: "add" | "move" | "remove", instance: ShiftInstance) => void;
};

function workerNames(
  state: RosterState,
  instanceId: string,
): string[] {
  const ids = state.assignments
    .filter((assignment) => assignment.shiftInstanceId === instanceId)
    .map((assignment) => assignment.workerId);
  return ids.map((id) => {
    const worker = state.workers.find((item: Worker) => item.id === id);
    return worker?.displayName ?? id;
  });
}

function ShiftCard({
  instance,
  state,
  shortage,
  conflict,
  onEdit,
  onAssignAction,
}: {
  instance: ShiftInstance;
  state: RosterState;
  shortage: boolean;
  conflict: boolean;
  onEdit: (instance: ShiftInstance) => void;
  onAssignAction: (action: "add" | "move" | "remove", instance: ShiftInstance) => void;
}) {
  const theme = SHIFT_THEME[instance.shiftType];
  const Icon = SHIFT_ICONS[instance.shiftType];
  const assigned = assignedCount(state.assignments, instance.id);
  const names = workerNames(state, instance.id);

  return (
    <article
      className={[
        "rounded-xl border p-2",
        theme.header,
        shortage ? "border-orange-400 ring-1 ring-orange-300" : "",
        conflict ? "border-rose-500 ring-1 ring-rose-300" : "",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-1">
        <div className={theme.text}>
          <p className="flex items-center gap-1 text-[11px] font-bold">
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {SHIFT_TYPE_LABELS[instance.shiftType]}
          </p>
          <p className={`text-[11px] tabular-nums ${theme.sub}`} dir="ltr">
            {formatClockRange(instance.startTime, instance.endTime)}
          </p>
        </div>
        <span
          className={[
            "rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
            shortage
              ? "bg-orange-600 text-white"
              : "bg-white/80 text-slate-700",
          ].join(" ")}
        >
          {assigned}/{instance.requiredHeadcount}
        </span>
      </div>

      {shortage && (
        <p className="mt-1 text-[11px] font-semibold text-orange-800">חסר שיבוץ</p>
      )}
      {names.length > 0 && (
        <p className="mt-1 text-[11px] text-slate-700">{names.join(" · ")}</p>
      )}

      <div className="mt-2 grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => onAssignAction("add", instance)}
          className="rounded-lg bg-white/80 px-1.5 py-1.5 text-[11px] font-semibold text-slate-700"
        >
          שיבוץ
        </button>
        <button
          type="button"
          onClick={() => onEdit(instance)}
          className="rounded-lg bg-white/80 px-1.5 py-1.5 text-[11px] font-semibold text-slate-700"
        >
          עריכה
        </button>
        <button
          type="button"
          onClick={() => onAssignAction("move", instance)}
          className="rounded-lg bg-white/80 px-1.5 py-1.5 text-[11px] font-semibold text-slate-700"
        >
          העברה
        </button>
        <button
          type="button"
          onClick={() => onAssignAction("remove", instance)}
          className="rounded-lg bg-white/80 px-1.5 py-1.5 text-[11px] font-semibold text-slate-700"
        >
          הסרה
        </button>
      </div>
    </article>
  );
}

export function RosterBoard({
  weekId,
  state,
  derived,
  visibleDays,
  onCreate,
  onEdit,
  onAssignAction,
}: RosterBoardProps) {
  const dates = getWeekDates(weekId);
  const today = new Date();
  const units = sortedActiveUnits(state.units);
  const conflictIds = new Set(
    derived.doubleBookings.flatMap((booking) => booking.instanceIds),
  );
  const shortageIds = new Set(derived.shortages.map((item) => item.instanceId));

  return (
    <div className="space-y-4">
      {units.map((unit) => (
        <section
          key={unit.id}
          aria-label={unit.nameHe}
          className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
        >
          <h2 className="mb-3 text-sm font-bold text-slate-900 sm:text-base">
            {unit.nameHe}
          </h2>
          <div className="overflow-x-auto pb-1">
            <div
              className="grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${visibleDays.length}, minmax(${visibleDays.length === 1 ? "0" : "8.75rem"}, 1fr))`,
                minWidth: visibleDays.length > 1 ? `${visibleDays.length * 8.75}rem` : undefined,
              }}
            >
              {visibleDays.map((dayIndex) => {
                const date = dates[dayIndex];
                const startDate = format(date, "yyyy-MM-dd");
                const header = formatDayHeader(date);
                const isToday = isSameDay(date, today);
                const weekend = isWeekendDayIndex(dayIndex);
                const instances = state.instances
                  .filter(
                    (instance) =>
                      instance.unitId === unit.id &&
                      instance.startDate === startDate &&
                      !instance.cancelled,
                  )
                  .slice()
                  .sort(
                    (a, b) =>
                      SHIFT_ORDER[a.shiftType] - SHIFT_ORDER[b.shiftType] ||
                      a.startTime.localeCompare(b.startTime),
                  );
                const undefinedHours =
                  unit.id === GAD5_UNIT_ID &&
                  weekdayOfDate(startDate) === 6 &&
                  derived.undefinedHours.some(
                    (slot) => slot.unitId === unit.id && slot.startDate === startDate,
                  );

                return (
                  <div
                    key={`${unit.id}-${startDate}`}
                    className={[
                      "min-w-0 rounded-xl border p-2",
                      isToday
                        ? "border-blue-300 bg-blue-50/40"
                        : weekend
                          ? "border-slate-200 bg-slate-50"
                          : "border-slate-100 bg-slate-50/60",
                    ].join(" ")}
                  >
                    <div className="mb-2 text-center">
                      <p className="text-xs font-bold text-slate-800">
                        {DAYS[dayIndex].label}
                      </p>
                      <p className="text-[11px] text-slate-500">{header.dateLabel}</p>
                    </div>

                    <div className="space-y-2">
                      {undefinedHours && instances.length === 0 && (
                        <p className="rounded-lg border border-dashed border-amber-300 bg-amber-50 px-2 py-3 text-center text-[11px] font-semibold text-amber-900">
                          {GAD5_SATURDAY_HOURS_MESSAGE}
                        </p>
                      )}
                      {undefinedHours && instances.length > 0 && (
                        <p className="text-[11px] font-medium text-amber-800">
                          {GAD5_SATURDAY_HOURS_MESSAGE}
                        </p>
                      )}
                      {instances.map((instance) => (
                        <ShiftCard
                          key={instance.id}
                          instance={instance}
                          state={state}
                          shortage={shortageIds.has(instance.id)}
                          conflict={conflictIds.has(instance.id)}
                          onEdit={onEdit}
                          onAssignAction={onAssignAction}
                        />
                      ))}
                      <button
                        type="button"
                        onClick={() => onCreate(unit.id, startDate)}
                        className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white px-2 py-2 text-[11px] font-semibold text-slate-600"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden />
                        הוספת משמרת
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
