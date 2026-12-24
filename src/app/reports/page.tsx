"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

export default function Page() {
  const [data, setData] = useState<{
    hoursByEmployee: Array<{ fullName: string; plannedHours: number; overtimeMinutes: number }>;
    leaveUsed: number;
    shortages: number;
  } | null>(null);
  useEffect(() => {
    api<NonNullable<typeof data>>("/api/v1/reports").then(setData).catch(() => setData(null));
  }, []);
  return (
    <PageFrame title="דוחות">
      {!data && <p>אין נתונים.</p>}
      {data && (
        <>
          <p>חופשות שאושרו: {data.leaveUsed}</p>
          <p>חוסרי שיבוץ: {data.shortages}</p>
          <ul className="mt-3 text-sm">
            {data.hoursByEmployee.map((row) => (
              <li key={row.fullName}>{row.fullName}: {row.plannedHours} שעות מתוכננות, {row.overtimeMinutes} דק׳ נוספות</li>
            ))}
          </ul>
        </>
      )}
    </PageFrame>
  );
}
