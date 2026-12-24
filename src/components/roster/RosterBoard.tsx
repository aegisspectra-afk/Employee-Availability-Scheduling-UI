"use client";

import { format } from "date-fns";
import { Plus } from "lucide-react";
import { DAYS } from "@/lib/constants";
import { formatDayHeader, getWeekDates, isWeekendDayIndex } from "@/lib/week-utils";
import {
  GAD5_SATURDAY_HOURS_MESSAGE,
  GAD5_UNIT_ID,
} from "@/lib/roster/constants";
import { weekdayOfDate } from "@/lib/roster/time";
import { sortedActiveUnits } from "@/lib/roster/catalog";
import type {
  RosterState,
  ShiftInstance,
  WeekDerived,
} from "@/lib/roster/types";
import { ShiftSlotCard } from "./ShiftSlotCard";

const SHIFT_ORDER = { morning: 0, afternoon: 1, night: 2 } as const;

type RosterBoardProps = {
  weekId: string;
  state: RosterState;
  derived: WeekDerived;
  visibleDays: number[];
  layout: "grid" | "stack";
  onCreate: (unitId: string, startDate: string) => void;
  onEdit: (instance: ShiftInstance) => void;
  onAddWorker: (instance: ShiftInstance) => void;
  onMove: (assignmentId: string) => void;
  onRemove: (assignmentId: string) => void;
};

export function RosterBoard({
  weekId,
  state,
  derived,
  visibleDays,
  layout,
  onCreate,
  onEdit,
  onAddWorker,
  onMove,
  onRemove,
}: RosterBoardProps) {
  const dates = getWeekDates(weekId);
  const units = sortedActiveUnits(state.units);
  const conflictIds = new Set(
    derived.doubleBookings.flatMap((booking) => booking.instanceIds),
  );
  const shortageIds = new Set(derived.shortages.map((item) => item.instanceId));

  return (
    <section
      aria-label="לוח סיור שבועי"
      className="min-w-0 w-full rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div
        className={layout === "grid" ? "w-full min-w-0" : "min-w-0"}
        style={
          layout === "grid"
            ? {
                display: "grid",
                gridTemplateColumns: `minmax(3.75rem, 5.5rem) repeat(${visibleDays.length}, minmax(0, 1fr))`,
              }
            : undefined
        }
      >
        {layout === "grid" && (
          <>
            <div
              className="sticky right-0 z-20 border-b border-slate-200 bg-slate-50 px-2 py-2 text-xs font-bold text-slate-600"
              style={{ top: "var(--schedule-sticky-offset, 0px)" }}
            >
              יחידה
            </div>
            {visibleDays.map((dayIndex) => {
              const header = formatDayHeader(dates[dayIndex]);
              return (
                <div
                  key={`head-${dayIndex}`}
                  className="sticky z-20 border-b border-slate-200 bg-slate-50 px-2 py-2 text-center"
                  style={{ top: "var(--schedule-sticky-offset, 0px)" }}
                >
                  <p className="text-xs font-bold text-slate-800">{DAYS[dayIndex].label}</p>
                  <p className="text-[11px] text-slate-500">{header.dateLabel}</p>
                </div>
              );
            })}
          </>
        )}
        {layout === "stack" &&
          visibleDays.map((dayIndex) => {
            const header = formatDayHeader(dates[dayIndex]);
            return (
              <div
                key={`stack-head-${dayIndex}`}
                className="sticky z-20 border-b border-slate-200 bg-slate-50 px-3 py-2"
                style={{ top: "var(--schedule-sticky-offset, 0px)" }}
              >
                <p className="text-sm font-bold text-slate-800">
                  {DAYS[dayIndex].label} {header.dateLabel}
                </p>
              </div>
            );
          })}

        {units.map((unit) => (
          <UnitBlock
            key={unit.id}
            unitId={unit.id}
            unitName={unit.nameHe}
            dates={dates}
            visibleDays={visibleDays}
            layout={layout}
            state={state}
            derived={derived}
            shortageIds={shortageIds}
            conflictIds={conflictIds}
            onCreate={onCreate}
            onEdit={onEdit}
            onAddWorker={onAddWorker}
            onMove={onMove}
            onRemove={onRemove}
          />
        ))}
      </div>
    </section>
  );
}

function UnitBlock({
  unitId,
  unitName,
  dates,
  visibleDays,
  layout,
  state,
  derived,
  shortageIds,
  conflictIds,
  onCreate,
  onEdit,
  onAddWorker,
  onMove,
  onRemove,
}: {
  unitId: string;
  unitName: string;
  dates: Date[];
  visibleDays: number[];
  layout: "grid" | "stack";
  state: RosterState;
  derived: WeekDerived;
  shortageIds: Set<string>;
  conflictIds: Set<string>;
  onCreate: (unitId: string, startDate: string) => void;
  onEdit: (instance: ShiftInstance) => void;
  onAddWorker: (instance: ShiftInstance) => void;
  onMove: (assignmentId: string) => void;
  onRemove: (assignmentId: string) => void;
}) {
  const cells = visibleDays.map((dayIndex) => {
    const date = dates[dayIndex];
    const startDate = format(date, "yyyy-MM-dd");
    const instances = state.instances
      .filter(
        (instance) =>
          instance.unitId === unitId &&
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
      unitId === GAD5_UNIT_ID &&
      weekdayOfDate(startDate) === 6 &&
      derived.undefinedHours.some(
        (slot) => slot.unitId === unitId && slot.startDate === startDate,
      );

    return (
      <div
        key={`${unitId}-${startDate}`}
        className={[
          "min-w-0 border-b border-slate-100 p-2",
          isWeekendDayIndex(dayIndex) ? "bg-slate-50/80" : "bg-white",
        ].join(" ")}
      >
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
            <ShiftSlotCard
              key={instance.id}
              instance={instance}
              state={state}
              shortage={shortageIds.has(instance.id)}
              conflict={conflictIds.has(instance.id)}
              onEdit={onEdit}
              onAddWorker={onAddWorker}
              onMove={onMove}
              onRemove={onRemove}
            />
          ))}
          <button
            type="button"
            onClick={() => onCreate(unitId, startDate)}
            className="flex w-full min-w-0 items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white px-1 py-1.5 text-center text-[10px] font-semibold leading-4 text-slate-600 sm:text-[11px]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            הוספת משמרת
          </button>
        </div>
      </div>
    );
  });

  if (layout === "stack") {
    return (
      <section aria-label={unitName} className="border-b border-slate-200">
        <h3 className="bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900">{unitName}</h3>
        {cells}
      </section>
    );
  }

  return (
    <>
      <div className="sticky right-0 z-10 flex min-w-0 items-start border-b border-l border-slate-100 bg-white px-1.5 py-3 text-xs font-bold leading-4 text-slate-900 sm:px-2 sm:text-sm">
        <span className="break-words">{unitName}</span>
      </div>
      {cells}
    </>
  );
}
