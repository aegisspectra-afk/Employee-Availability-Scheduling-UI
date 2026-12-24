"use client";

import { format } from "date-fns";
import { ChevronDown, ChevronLeft, Moon } from "lucide-react";
import { DAYS } from "@/lib/constants";
import { formatDayHeader, getWeekDates, isWeekendDayIndex } from "@/lib/week-utils";
import { SHIFT_TYPE_LABELS } from "@/lib/roster/constants";
import { assignedCount } from "@/lib/roster/derived";
import {
  crossesMidnight,
  formatDurationHours,
  instanceDurationHours,
} from "@/lib/roster/time";
import { sortedActiveUnits } from "@/lib/roster/catalog";
import type {
  RosterState,
  ShiftInstance,
  ShiftType,
  WeekDerived,
} from "@/lib/roster/types";
import { ClockRange } from "./ClockRange";

const SHIFT_ROWS: ShiftType[] = ["morning", "afternoon", "night"];

type RosterBoardProps = {
  weekId: string;
  state: RosterState;
  derived: WeekDerived;
  visibleDays: number[];
  layout: "grid" | "stack";
  shortageOnly: boolean;
  collapsedUnits: Set<string>;
  today: string;
  onToggleUnit: (unitId: string) => void;
  onOpenShift: (instance: ShiftInstance) => void;
  onDropWorker: (instanceId: string, workerId: string) => void;
  onCreate: (unitId: string, startDate: string) => void;
  swapSourceInstanceId?: string | null;
};

function instancesFor(
  state: RosterState,
  unitId: string,
  startDate: string,
  shiftType: ShiftType,
): ShiftInstance[] {
  return state.instances
    .filter(
      (instance) =>
        instance.unitId === unitId &&
        instance.startDate === startDate &&
        instance.shiftType === shiftType &&
        !instance.cancelled,
    )
    .slice()
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

function ShiftCell({
  instance,
  state,
  shortage,
  swapSource,
  onOpenShift,
  onDropWorker,
}: {
  instance: ShiftInstance;
  state: RosterState;
  shortage: boolean;
  swapSource: boolean;
  onOpenShift: (instance: ShiftInstance) => void;
  onDropWorker: (instanceId: string, workerId: string) => void;
}) {
  const assigned = assignedCount(state.assignments, instance.id);
  const names = state.assignments
    .filter((assignment) => assignment.shiftInstanceId === instance.id)
    .map(
      (assignment) =>
        state.workers.find((worker) => worker.id === assignment.workerId)
          ?.displayName ?? assignment.workerId,
    );
  const overnight = crossesMidnight(instance.startTime, instance.endTime);

  return (
    <button
      type="button"
      id={`shift-${instance.id}`}
      onClick={() => onOpenShift(instance)}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(event) => {
        event.preventDefault();
        const workerId = event.dataTransfer.getData("text/worker-id");
        if (workerId) onDropWorker(instance.id, workerId);
      }}
      className={[
        "flex min-h-12 w-full min-w-0 flex-col items-stretch rounded-md border px-1.5 py-1 text-right",
        swapSource
          ? "border-red-600 bg-red-50 ring-2 ring-red-500"
          : shortage
            ? "border-orange-400 bg-orange-50"
            : "border-emerald-200 bg-emerald-50/70",
      ].join(" ")}
    >
      <span className="flex items-center justify-between gap-1 text-[10px] text-slate-600">
        <span className="flex min-w-0 flex-col">
          <ClockRange startTime={instance.startTime} endTime={instance.endTime} />
          <span>{formatDurationHours(instanceDurationHours(instance))} שע׳</span>
        </span>
        <span className="tabular-nums font-semibold">
          {assigned}/{instance.requiredHeadcount}
        </span>
      </span>
      {overnight && (
        <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-700">
          <Moon className="h-3 w-3" aria-hidden />
          חוצה חצות
        </span>
      )}
      {names.length > 0 ? (
        <span className="mt-0.5 text-[11px] font-semibold leading-4 text-slate-900">
          {names.join(" · ")}
        </span>
      ) : (
        <span className="mt-0.5 text-[11px] font-semibold text-orange-800">חסר שיבוץ</span>
      )}
    </button>
  );
}

export function RosterBoard({
  weekId,
  state,
  derived,
  visibleDays,
  layout,
  shortageOnly,
  collapsedUnits,
  today,
  onToggleUnit,
  onOpenShift,
  onDropWorker,
  onCreate,
  swapSourceInstanceId = null,
}: RosterBoardProps) {
  const dates = getWeekDates(weekId);
  const units = sortedActiveUnits(state.units);
  const shortageIds = new Set(derived.shortages.map((item) => item.instanceId));
  const dayIndexes = layout === "stack" ? visibleDays.slice(0, 1) : visibleDays;

  return (
    <section
      aria-label="לוח סידור שבועי"
      className={[
        "w-full min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm",
        layout === "grid"
          ? "max-h-[calc(100dvh-var(--schedule-sticky-offset)-7.5rem)] overflow-auto"
          : "overflow-visible",
      ].join(" ")}
    >
      <div
        className="grid min-w-0"
        style={{
          gridTemplateColumns: `7.25rem repeat(${dayIndexes.length}, minmax(6.75rem, 1fr))`,
          minWidth: layout === "grid" ? `${7.25 + dayIndexes.length * 6.75}rem` : undefined,
        }}
      >
        <div
          className="sticky z-20 border-b border-l border-slate-200 bg-white px-2 py-2 text-xs font-bold text-slate-700"
          style={{
            top: layout === "grid" ? 0 : "var(--schedule-sticky-offset)",
            right: 0,
          }}
        >
          יחידה
        </div>
        {dayIndexes.map((dayIndex) => {
          const date = dates[dayIndex];
          const startDate = format(date, "yyyy-MM-dd");
          const current = startDate === today;
          return (
            <div
              key={startDate}
              className={[
                "sticky z-10 border-b border-slate-200 px-1 py-2 text-center text-[11px] font-bold",
                current ? "bg-blue-50 text-blue-900" : "bg-white text-slate-800",
                isWeekendDayIndex(dayIndex) && !current ? "bg-slate-50" : "",
              ].join(" ")}
              style={{ top: layout === "grid" ? 0 : "var(--schedule-sticky-offset)" }}
            >
              <div>{DAYS[dayIndex]?.label}</div>
              <div className="font-medium text-slate-500">{formatDayHeader(date).dateLabel}</div>
            </div>
          );
        })}

        {units.map((unit) => {
          const collapsed = collapsedUnits.has(unit.id);
          const unitRows = SHIFT_ROWS.filter((shiftType) =>
            dayIndexes.some((dayIndex) => {
              const startDate = format(dates[dayIndex], "yyyy-MM-dd");
              return instancesFor(state, unit.id, startDate, shiftType).length > 0;
            }),
          );
          const visibleRows = shortageOnly
            ? unitRows.filter((shiftType) =>
                dayIndexes.some((dayIndex) => {
                  const startDate = format(dates[dayIndex], "yyyy-MM-dd");
                  return instancesFor(state, unit.id, startDate, shiftType).some(
                    (instance) => shortageIds.has(instance.id),
                  );
                }),
              )
            : unitRows;

          if (shortageOnly && visibleRows.length === 0) return null;

          return (
            <div key={unit.id} className="contents">
              <button
                type="button"
                onClick={() => onToggleUnit(unit.id)}
                className="z-10 col-span-full flex items-center border-b border-slate-200 bg-slate-100 py-1.5 text-right text-xs font-bold text-slate-900"
                style={{ gridColumn: "1 / -1" }}
              >
                <span className="sticky right-0 flex items-center gap-1 bg-slate-100 px-2">
                  {collapsed ? (
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {unit.nameHe}
                </span>
              </button>
              {!collapsed &&
                visibleRows.map((shiftType) => (
                  <div key={`${unit.id}-${shiftType}`} className="contents">
                    <div
                      className="sticky right-0 z-10 flex min-w-0 items-start border-b border-l border-slate-100 bg-white px-1.5 py-1.5 text-[11px] font-bold text-slate-800"
                    >
                      {SHIFT_TYPE_LABELS[shiftType]}
                    </div>
                    {dayIndexes.map((dayIndex) => {
                      const startDate = format(dates[dayIndex], "yyyy-MM-dd");
                      const instances = instancesFor(
                        state,
                        unit.id,
                        startDate,
                        shiftType,
                      ).filter(
                        (instance) => !shortageOnly || shortageIds.has(instance.id),
                      );
                      const current = startDate === today;
                      return (
                        <div
                          key={`${unit.id}-${shiftType}-${startDate}`}
                          className={[
                            "min-w-0 border-b border-slate-100 p-1",
                            current ? "bg-blue-50/60" : "bg-white",
                          ].join(" ")}
                        >
                          {instances.length === 0 ? (
                            shortageOnly ? (
                              <span className="block min-h-8" />
                            ) : (
                              <button
                                type="button"
                                onClick={() => onCreate(unit.id, startDate)}
                                className="min-h-8 w-full rounded-md border border-dashed border-slate-200 text-[10px] text-slate-400"
                              >
                                אין משמרת
                              </button>
                            )
                          ) : (
                            <div className="space-y-1">
                              {instances.map((instance) => (
                                <ShiftCell
                                  key={instance.id}
                                  instance={instance}
                                  state={state}
                                  shortage={shortageIds.has(instance.id)}
                                  swapSource={swapSourceInstanceId === instance.id}
                                  onOpenShift={onOpenShift}
                                  onDropWorker={onDropWorker}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
