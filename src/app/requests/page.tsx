"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

export default function Page() {
  const [data, setData] = useState<{
    availability: Array<{ id: string; employeeName: string; workDate: string; startTime: string; endTime: string; status: string }>;
    submittedEmployeeIds: string[];
    employees: Array<{ id: string; fullName: string }>;
  } | null>(null);
  useEffect(() => {
    api<NonNullable<typeof data>>("/api/v1/availability").then(setData).catch(() => setData(null));
  }, []);
  const missing = data?.employees.filter((employee) => !data.submittedEmployeeIds.includes(employee.id)) ?? [];
  return (
    <PageFrame title="זמינות עובדים">
      <p className="mb-3 text-sm text-slate-500">הגשה חסרה אינה אי־זמינות.</p>
      <h2 className="font-semibold">טרם הגישו</h2>
      <ul className="mb-4 text-sm">{missing.map((employee) => <li key={employee.id}>{employee.fullName}</li>)}</ul>
      <h2 className="font-semibold">חלונות שהוגשו</h2>
      <ul className="text-sm">
        {data?.availability.map((row) => (
          <li key={row.id}>{row.employeeName} · {row.workDate} · {row.startTime}–{row.endTime} · {row.status}</li>
        ))}
      </ul>
    </PageFrame>
  );
}
