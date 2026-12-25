"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { AVAILABILITY_STATUS_LABELS, LEAVE_KIND_LABELS, formatWhen, labelOf } from "@/components/personnel/labels";

export default function Page() {
  const [data, setData] = useState<{
    availability: Array<{ id: string; employeeId: string; employeeName: string; workDate: string; startTime: string; endTime: string; status: string }>;
    submittedEmployeeIds: string[];
    employees: Array<{ id: string; fullName: string }>;
    approvedLeave: Array<{ id: string; employeeName: string; startsAt: string; endsAt: string; kind: string }>;
  } | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [workDate, setWorkDate] = useState("");
  async function load() {
    const next = await api<NonNullable<typeof data>>("/api/v1/availability");
    setData(next);
    if (!employeeId && next.employees[0]) setEmployeeId(next.employees[0].id);
  }
  useEffect(() => {
    load().catch(() => setData(null));
  }, []);
  const missing = data?.employees.filter((employee) => !data.submittedEmployeeIds.includes(employee.id)) ?? [];
  return (
    <PageFrame title="זמינות עובדים">
      <p className="mb-3 text-sm text-slate-500">מוצגות בקשות שהוגשו, מגבלות שאושרו, והיעדרויות רשמיות. הגשה חסרה אינה אי־זמינות.</p>
      <h2 className="font-semibold">טרם הגישו</h2>
      <ul className="mb-4 text-sm">{missing.map((employee) => <li key={employee.id}>{employee.fullName}</li>)}</ul>
      <h2 className="font-semibold">חלונות שהוגשו</h2>
      <ul className="mb-4 text-sm">
        {data?.availability.filter((row) => row.status !== "approved_constraint").map((row) => (
          <li key={row.id}>{row.employeeName} · {formatWhen(row.workDate)} · {row.startTime}–{row.endTime} · {labelOf(AVAILABILITY_STATUS_LABELS, row.status)}</li>
        ))}
      </ul>
      <h2 className="font-semibold">מגבלות שאושרו</h2>
      <ul className="mb-4 text-sm">
        {data?.availability.filter((row) => row.status === "approved_constraint").map((row) => (
          <li key={row.id}>{row.employeeName} · {formatWhen(row.workDate)} · {row.startTime}–{row.endTime}</li>
        ))}
      </ul>
      <form
        className="mb-6 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          api("/api/v1/availability", {
            method: "PATCH",
            body: JSON.stringify({ employeeId, workDate, startTime: "00:00", endTime: "23:59" }),
          }).then(load);
        }}
      >
        <select className="rounded border px-3 py-2" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
          {data?.employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.fullName}</option>)}
        </select>
        <input className="rounded border px-3 py-2" type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} />
        <button className="rounded bg-slate-900 px-3 py-2 text-white">אישור מגבלה ליום</button>
      </form>
      <h2 className="font-semibold">היעדרויות רשמיות</h2>
      <ul className="text-sm">
        {data?.approvedLeave.map((row) => (
          <li key={row.id}>{row.employeeName} · {labelOf(LEAVE_KIND_LABELS, row.kind)} · {formatWhen(row.startsAt)} עד {formatWhen(row.endsAt)}</li>
        ))}
      </ul>
    </PageFrame>
  );
}
