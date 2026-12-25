"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { getWeekId } from "@/lib/week-utils";
import { formatWhen } from "@/components/personnel/labels";

export default function Page() {
  const [weekStart, setWeekStart] = useState("");
  const [rows, setRows] = useState<Array<{ id: string; startDate: string; startTime: string; endTime: string; unitId: string }>>([]);
  const [units, setUnits] = useState<Array<{ id: string; nameHe: string }>>([]);

  useEffect(() => {
    if (!weekStart) {
      setWeekStart(getWeekId());
      return;
    }
    api<{ shifts: typeof rows; units: typeof units }>(`/api/v1/schedule?weekStart=${weekStart}`)
      .then((data) => {
        setRows(data.shifts);
        setUnits(data.units);
      })
      .catch(() => setRows([]));
  }, [weekStart]);

  return (
    <PageFrame title="המשמרות שלי">
      <input className="mb-3 rounded border px-3 py-2" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />
      {rows.length === 0 && <p className="text-sm text-slate-500">אין משמרות שפורסמו בשבוע זה.</p>}
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            {formatWhen(row.startDate)} · {row.startTime}–{row.endTime}
            {row.endTime < row.startTime ? " למחרת" : ""} · {units.find((unit) => unit.id === row.unitId)?.nameHe ?? ""}
          </li>
        ))}
      </ul>
    </PageFrame>
  );
}
