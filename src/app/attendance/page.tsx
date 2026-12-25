"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { useSession } from "@/hooks/useSession";
import { formatWhen } from "@/components/personnel/labels";

type Row = {
  id: string;
  employeeName: string;
  planned: string;
  plannedHours: number;
  actualStart: string | null;
  actualEnd: string | null;
  overtimeMinutes: number;
  lateMinutes: number;
  absent: boolean;
};

export default function Page() {
  const { user } = useSession();
  const [rows, setRows] = useState<Row[]>([]);
  const [shifts, setShifts] = useState<Array<{ shiftId: string; label: string }>>([]);
  const [shiftId, setShiftId] = useState("");
  const [actualStart, setActualStart] = useState("");
  const [actualEnd, setActualEnd] = useState("");
  const [error, setError] = useState("");
  async function load() {
    const data = await api<{ attendance: Row[]; publishedShifts: Array<{ shiftId: string; label: string }> }>("/api/v1/attendance");
    setRows(data.attendance);
    setShifts(data.publishedShifts);
    if (!shiftId && data.publishedShifts[0]) setShiftId(data.publishedShifts[0].shiftId);
  }
  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);
  return (
    <PageFrame title="נוכחות ושעות עבודה">
      <p className="mb-3 text-sm text-slate-500">השוואה מול הסידור שפורסם. שעות בפועל מחושבות לפי תאריך ושעה, כולל משמרת שחוצה חצות.</p>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {user?.portal === "employee" && (
        <form
          className="mb-4 grid max-w-xl gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            api("/api/v1/attendance", { method: "POST", body: JSON.stringify({ shiftId, actualStart, actualEnd }) })
              .then(load)
              .catch((err) => setError(err.message));
          }}
        >
          <select className="rounded border px-3 py-2" value={shiftId} onChange={(e) => setShiftId(e.target.value)}>
            {shifts.map((shift) => <option key={shift.shiftId} value={shift.shiftId}>{shift.label}</option>)}
          </select>
          <input className="rounded border px-3 py-2" type="datetime-local" value={actualStart} onChange={(e) => setActualStart(e.target.value)} />
          <input className="rounded border px-3 py-2" type="datetime-local" value={actualEnd} onChange={(e) => setActualEnd(e.target.value)} />
          <div className="flex gap-2">
            <button className="rounded bg-slate-900 px-3 py-2 text-white">דיווח נוכחות</button>
            <button
              type="button"
              className="rounded border px-3 py-2"
              onClick={() => api("/api/v1/attendance", { method: "POST", body: JSON.stringify({ shiftId, absent: true }) }).then(load)}
            >
              דיווח היעדרות
            </button>
          </div>
        </form>
      )}
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="border p-2">עובד</th>
            <th className="border p-2">מתוכנן</th>
            <th className="border p-2">בפועל</th>
            <th className="border p-2">איחור</th>
            <th className="border p-2">נוספות</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="border p-2">{row.employeeName}</td>
              <td className="border p-2">{row.planned.replace(/^(\d{4})-(\d{2})-(\d{2})/, (_, year, month, day) => `${Number(day)}.${Number(month)}.${year}`)}</td>
              <td className="border p-2">{row.absent ? "נעדר" : `${formatWhen(row.actualStart) || "—"} עד ${formatWhen(row.actualEnd) || "—"}`}</td>
              <td className="border p-2">{row.lateMinutes}</td>
              <td className="border p-2">{row.overtimeMinutes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </PageFrame>
  );
}
