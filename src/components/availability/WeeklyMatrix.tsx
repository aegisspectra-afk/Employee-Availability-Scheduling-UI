"use client";

import { AVAILABILITY_SHIFTS, addDaysYmd, type AvailabilityCell } from "@/lib/workforce/availability-cycle";
import { SHIFT_TYPE_LABELS } from "@/lib/roster/constants";

const DAY_LABELS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];

function nextStatus(status: AvailabilityCell["status"]): AvailabilityCell["status"] {
  return status === "available" ? "unavailable" : "available";
}

export function WeeklyMatrix({
  weekStart,
  cells,
  disabled,
  onChange,
}: {
  weekStart: string;
  cells: AvailabilityCell[];
  disabled: boolean;
  onChange: (cells: AvailabilityCell[]) => void;
}) {
  const dates = Array.from({ length: 7 }, (_, index) => addDaysYmd(weekStart, index));

  function setCells(next: AvailabilityCell[]) {
    if (!disabled) onChange(next);
  }

  function toggleCell(workDate: string, shiftType: AvailabilityCell["shiftType"]) {
    setCells(cells.map((cell) => (cell.workDate === workDate && cell.shiftType === shiftType ? { ...cell, status: nextStatus(cell.status) } : cell)));
  }

  function toggleDay(workDate: string) {
    const dayCells = cells.filter((cell) => cell.workDate === workDate);
    const allAvailable = dayCells.every((cell) => cell.status === "available");
    const status = allAvailable ? "unavailable" : "available";
    setCells(cells.map((cell) => (cell.workDate === workDate ? { ...cell, status } : cell)));
  }

  function toggleShift(shiftType: AvailabilityCell["shiftType"]) {
    const shiftCells = cells.filter((cell) => cell.shiftType === shiftType);
    const allAvailable = shiftCells.every((cell) => cell.status === "available");
    const status = allAvailable ? "unavailable" : "available";
    setCells(cells.map((cell) => (cell.shiftType === shiftType ? { ...cell, status } : cell)));
  }

  return (
    <div className="overflow-x-auto rounded-[8px] bg-[#0D203B] p-3 text-white">
      <table className="w-full min-w-[36rem] border-separate border-spacing-1 text-center text-sm">
        <thead>
          <tr>
            <th className="px-2 py-2 text-right text-xs font-medium text-sky-100">משמרת</th>
            {dates.map((date, index) => (
              <th key={date} className="px-1 py-1">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleDay(date)}
                  className="w-full rounded-[8px] px-1 py-2 text-xs font-semibold hover:bg-white/10 disabled:opacity-70"
                >
                  <span className="block">{DAY_LABELS[index]}</span>
                  <span className="block text-[10px] font-normal text-sky-100">{date.slice(8)}.{date.slice(5, 7)}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {AVAILABILITY_SHIFTS.map((shiftType) => (
            <tr key={shiftType}>
              <th className="px-1 py-1 text-right">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleShift(shiftType)}
                  className="rounded-[8px] px-2 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-70"
                >
                  {SHIFT_TYPE_LABELS[shiftType]}
                </button>
              </th>
              {dates.map((date) => {
                const cell = cells.find((item) => item.workDate === date && item.shiftType === shiftType);
                const status = cell?.status ?? "unset";
                return (
                  <td key={`${date}-${shiftType}`}>
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label={`${SHIFT_TYPE_LABELS[shiftType]} ${date}`}
                      onClick={() => toggleCell(date, shiftType)}
                      className={[
                        "flex h-12 w-full items-center justify-center rounded-[8px] text-lg font-semibold transition duration-200 motion-reduce:transition-none",
                        status === "available" ? "bg-[#d9f5e8] text-[#16A36A]" : "",
                        status === "unavailable" ? "bg-[#fde8e8] text-[#DC4545]" : "",
                        status === "unset" ? "bg-white/10 text-white/40" : "",
                        disabled ? "" : "active:scale-95",
                      ].join(" ")}
                    >
                      {status === "available" ? "✓" : status === "unavailable" ? "×" : ""}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
