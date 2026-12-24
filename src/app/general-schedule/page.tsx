"use client";

import { useEffect, useMemo, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { format } from "date-fns";
import { getWeekId, getWeekDates } from "@/lib/week-utils";

type Board = {
  weekStart: string;
  units: Array<{ id: string; nameHe: string }>;
  shifts: Array<{
    id: string;
    unitId: string;
    startDate: string;
    shiftType: string;
    startTime: string;
    endTime: string;
    cancelled: boolean;
    published: boolean;
  }>;
  assignments: Array<{ id: string; shiftId: string; employeeId: string; state: string }>;
  employees: Array<{ id: string; fullName: string }>;
  versions: Array<{ versionNumber: number; publishedAt: string }>;
};

const TYPES = [
  ["morning", "בוקר"],
  ["afternoon", "צהריים"],
  ["night", "לילה"],
] as const;

export default function Page() {
  const [weekStart, setWeekStart] = useState("");
  const [board, setBoard] = useState<Board | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [error, setError] = useState("");

  async function load(week = weekStart) {
    const data = await api<Board>(`/api/v1/schedule?weekStart=${week}`);
    setBoard(data);
    if (!employeeId && data.employees[0]) setEmployeeId(data.employees[0].id);
  }

  useEffect(() => {
    if (!weekStart) {
      setWeekStart(getWeekId());
      return;
    }
    load().catch((err) => setError(err.message));
  }, [weekStart]);

  const dates = useMemo(
    () => (weekStart ? getWeekDates(weekStart).map((date) => format(date, "yyyy-MM-dd")) : []),
    [weekStart],
  );

  async function assign(shiftId: string) {
    setError("");
    try {
      await api("/api/v1/schedule/assign", { method: "POST", body: JSON.stringify({ shiftId, employeeId }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "נחסם");
    }
  }

  return (
    <PageFrame title="סידור כללי">
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="rounded border px-3 py-2" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />
        <button className="rounded bg-slate-900 px-3 py-2 text-white" onClick={() => api("/api/v1/schedule", { method: "POST", body: JSON.stringify({ weekStart }) }).then(() => load())}>
          יצירת שבוע
        </button>
        <button className="rounded bg-blue-700 px-3 py-2 text-white" onClick={() => api("/api/v1/schedule/publish", { method: "POST", body: JSON.stringify({ weekStart }) }).then(() => load())}>
          פרסום
        </button>
        <select className="rounded border px-3 py-2" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
          {board?.employees.map((employee) => (
            <option key={employee.id} value={employee.id}>{employee.fullName}</option>
          ))}
        </select>
      </div>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <p className="mb-3 text-sm text-slate-500">גרסאות שפורסמו: {board?.versions.length ?? 0}</p>
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="border bg-slate-50 p-2">יחידה</th>
              {dates.map((date) => (
                <th key={date} className="border bg-slate-50 p-2">{date}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {board?.units.map((unit) => (
              <tr key={unit.id}>
                <td className="border p-2 font-medium">{unit.nameHe}</td>
                {dates.map((date) => (
                  <td key={date} className="border p-2 align-top">
                    {TYPES.map(([type, label]) => {
                      const shift = board.shifts.find((item) => item.unitId === unit.id && item.startDate === date && item.shiftType === type && !item.cancelled);
                      if (!shift) return null;
                      const assigned = board.assignments.filter((row) => row.shiftId === shift.id);
                      return (
                        <div key={shift.id} className="mb-2 rounded bg-slate-50 p-2">
                          <div className="font-medium">{label} {shift.startTime}–{shift.endTime}</div>
                          {assigned.map((row) => {
                            const employee = board.employees.find((item) => item.id === row.employeeId);
                            return (
                              <button
                                key={row.id}
                                className="mt-1 block text-right text-blue-700"
                                onClick={() => api("/api/v1/schedule/unassign", { method: "POST", body: JSON.stringify({ assignmentId: row.id }) }).then(() => load())}
                              >
                                {employee?.fullName ?? row.employeeId} · הסרה
                              </button>
                            );
                          })}
                          <button className="mt-1 text-xs text-slate-600" onClick={() => assign(shift.id)}>שיבוץ העובד הנבחר</button>
                        </div>
                      );
                    })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageFrame>
  );
}
