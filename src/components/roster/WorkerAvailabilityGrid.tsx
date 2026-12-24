"use client";

import {
  AVAILABILITY_COLUMNS,
  AVAILABILITY_ROWS,
} from "@/lib/roster/availability";
import type { AvailabilityMark, ShiftType } from "@/lib/roster/types";
import {
  AvailabilityMarkIcon,
  availabilityMarkLabel,
} from "./AvailabilityMarkIcon";

type WorkerAvailabilityGridProps = {
  workerName: string;
  markFor: (day: number, shift: ShiftType) => AvailabilityMark;
  compact?: boolean;
  draftSelected?: (day: number, shift: ShiftType) => boolean;
  onToggle?: (day: number, shift: ShiftType) => void;
};

export function WorkerAvailabilityGrid({
  workerName,
  markFor,
  compact = false,
  draftSelected,
  onToggle,
}: WorkerAvailabilityGridProps) {
  const cellClass = compact ? "h-5" : "h-9";

  return (
    <div
      role="table"
      aria-label={`זמינות ${workerName}`}
      className="grid gap-0.5 text-center"
      style={{
        gridTemplateColumns: `${compact ? "2.4rem" : "3.25rem"} repeat(7, minmax(0, 1fr))`,
      }}
    >
      <div role="row" className="contents">
        <span role="columnheader" className="text-slate-400">
          <span className="sr-only">משמרת</span>
        </span>
        {AVAILABILITY_COLUMNS.map((column) => (
          <span
            key={column.day}
            role="columnheader"
            className={[
              "font-semibold text-slate-600",
              compact ? "text-[9px]" : "text-[11px]",
            ].join(" ")}
          >
            {column.label}
          </span>
        ))}
      </div>
      {AVAILABILITY_ROWS.map((row) => (
        <div key={row.shift} role="row" className="contents">
          <span
            role="rowheader"
            className={[
              "self-center text-right font-medium text-slate-600",
              compact ? "text-[9px]" : "text-xs",
            ].join(" ")}
          >
            {row.label}
          </span>
          {AVAILABILITY_COLUMNS.map((column) => {
            const mark = markFor(column.day, row.shift);
            const selected = draftSelected?.(column.day, row.shift) ?? false;
            const label = `${column.label} ${row.label}: ${
              selected && mark === "empty"
                ? "סומן להגשה"
                : availabilityMarkLabel(mark)
            }`;
            const className = [
              "flex items-center justify-center rounded-md border",
              cellClass,
              mark === "empty" && !selected
                ? "border-slate-200 bg-slate-50"
                : "border-slate-200 bg-white",
              selected ? "border-blue-400 bg-blue-50" : "",
            ].join(" ");

            if (!onToggle) {
              return (
                <span key={column.day} role="cell" title={label} className={className}>
                  <AvailabilityMarkIcon mark={mark} compact={compact} />
                  <span className="sr-only">{label}</span>
                </span>
              );
            }

            return (
              <span key={column.day} role="cell" className="contents">
                <button
                  type="button"
                  aria-label={label}
                  aria-pressed={selected}
                  onClick={() => onToggle(column.day, row.shift)}
                  className={className}
                >
                  <AvailabilityMarkIcon mark={mark} compact={compact} />
                </button>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
