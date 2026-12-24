"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { getWeekId } from "@/lib/week-utils";

export default function Page() {
  const [rows, setRows] = useState<Array<{ id: string; startDate: string; startTime: string; endTime: string }>>([]);
  useEffect(() => {
    api<{ shifts: typeof rows }>(`/api/v1/schedule?weekStart=${getWeekId(new Date())}`).then((data) => setRows(data.shifts)).catch(() => setRows([]));
  }, []);
  return (
    <PageFrame title="המשמרות שלי">
      {rows.length === 0 && <p className="text-sm text-slate-500">אין משמרות שפורסמו השבוע.</p>}
      <ul>
        {rows.map((row) => (
          <li key={row.id}>{row.startDate} · {row.startTime}–{row.endTime}</li>
        ))}
      </ul>
    </PageFrame>
  );
}
