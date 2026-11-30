"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

export type BoardRange = "day" | "3days" | "week";

export const RANGE_SIZE: Record<BoardRange, number> = {
  day: 1,
  "3days": 3,
  week: 7,
};

const OPTIONS: Array<{ value: BoardRange; label: string }> = [
  { value: "day", label: "יום" },
  { value: "3days", label: "3 ימים" },
  { value: "week", label: "שבוע" },
];

const navBtn =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40";

type RangeToggleProps = {
  range: BoardRange;
  onRangeChange: (range: BoardRange) => void;
  onPrevWindow: () => void;
  onNextWindow: () => void;
};

/** Thins the board out: one day, three days, or the whole week. */
export function RangeToggle({
  range,
  onRangeChange,
  onPrevWindow,
  onNextWindow,
}: RangeToggleProps) {
  return (
    <div className="flex items-center gap-1.5">
      <div
        role="tablist"
        aria-label="טווח תצוגה"
        className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
      >
        {OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={range === option.value}
            onClick={() => onRangeChange(option.value)}
            className={[
              "rounded-md px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40",
              range === option.value
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700",
            ].join(" ")}
          >
            {option.label}
          </button>
        ))}
      </div>

      {range !== "week" && (
        <>
          <button
            type="button"
            onClick={onPrevWindow}
            aria-label={range === "day" ? "יום קודם" : "ימים קודמים"}
            className={navBtn}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onNextWindow}
            aria-label={range === "day" ? "יום הבא" : "ימים הבאים"}
            className={navBtn}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
        </>
      )}
    </div>
  );
}
