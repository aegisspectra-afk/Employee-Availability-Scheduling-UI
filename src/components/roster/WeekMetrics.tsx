"use client";

import type { WeekStaffing } from "@/lib/roster/derived";

const CARDS: Array<{ key: keyof WeekStaffing; label: string; suffix?: string }> = [
  { key: "required", label: "תקן נדרש" },
  { key: "assigned", label: "משובצים" },
  { key: "shortages", label: "חוסרים" },
  { key: "fillPercent", label: "אחוז איוש", suffix: "%" },
];

export function WeekMetrics({ staffing }: { staffing: WeekStaffing }) {
  return (
    <div
      aria-label="מדדי השבוע"
      className="grid grid-cols-2 gap-2 sm:grid-cols-4"
    >
      {CARDS.map((card) => (
        <div
          key={card.key}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2"
        >
          <p className="text-[11px] font-semibold text-slate-500">{card.label}</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
            {staffing[card.key]}
            {card.suffix ?? ""}
          </p>
        </div>
      ))}
    </div>
  );
}
