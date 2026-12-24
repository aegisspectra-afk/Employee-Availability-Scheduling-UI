"use client";

import { useEffect, useMemo, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval } from "date-fns";
import { getWeekId, getWeekDates, shiftWeek } from "@/lib/week-utils";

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
  employees: Array<{ id: string; fullName: string; homeUnitId: string | null }>;
  versions: Array<{ versionNumber: number; publishedAt: string; publishedBy: string }>;
  dayStructures: Array<{ unitId: string; date: string; structure: string }>;
  canEdit: boolean;
};

const TYPES = [
  ["morning", "בוקר"],
  ["afternoon", "צהריים"],
  ["night", "לילה"],
] as const;

export default function Page() {
  const [weekStart, setWeekStart] = useState("");
  const [view, setView] = useState<"day" | "week" | "month">("week");
  const [selectedDate, setSelectedDate] = useState("");
  const [unitId, setUnitId] = useState("");
  const [board, setBoard] = useState<Board | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load(week = weekStart) {
    const data = await api<Board>(`/api/v1/schedule?weekStart=${week}`);
    setBoard(data);
    if (!employeeId && data.employees[0]) setEmployeeId(data.employees[0].id);
  }

  useEffect(() => {
    if (!weekStart) {
      const week = getWeekId();
      setWeekStart(week);
      setSelectedDate(week);
      return;
    }
    load().catch((err) => setError(err.message));
  }, [weekStart]);

  const dates = useMemo(
    () => (weekStart ? getWeekDates(weekStart).map((date) => format(date, "yyyy-MM-dd")) : []),
    [weekStart],
  );
  const visibleDates = view === "day" ? dates.filter((date) => date === selectedDate) : dates;
  const units = board?.units.filter((unit) => !unitId || unit.id === unitId) ?? [];

  const monthDays = useMemo(() => {
    if (!selectedDate) return [];
    const start = startOfMonth(parseISO(selectedDate));
    const end = endOfMonth(parseISO(selectedDate));
    return eachDayOfInterval({ start, end }).map((date) => format(date, "yyyy-MM-dd"));
  }, [selectedDate]);

  async function assign(shiftId: string, nextEmployeeId = employeeId) {
    setError("");
    setNotice("");
    try {
      const result = await api<{ findings?: Array<{ status: string; message: string }> }>("/api/v1/schedule/assign", {
        method: "POST",
        body: JSON.stringify({ shiftId, employeeId: nextEmployeeId }),
      });
      const warning = result.findings?.find((item) => item.status === "WARNING");
      setNotice(warning ? warning.message : "העובד שובץ.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "נחסם");
    }
  }

  return (
    <PageFrame title="סידור כללי">
      <div className="mb-4 flex flex-wrap gap-2">
        <button className="rounded border px-3 py-2" onClick={() => setWeekStart(shiftWeek(weekStart, -1))}>שבוע קודם</button>
        <input className="rounded border px-3 py-2" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />
        <button className="rounded border px-3 py-2" onClick={() => setWeekStart(shiftWeek(weekStart, 1))}>שבוע הבא</button>
        {(["day", "week", "month"] as const).map((item) => (
          <button key={item} className={`rounded px-3 py-2 ${view === item ? "bg-slate-900 text-white" : "border"}`} onClick={() => setView(item)}>
            {item === "day" ? "יומי" : item === "week" ? "שבועי" : "חודשי"}
          </button>
        ))}
        <select className="rounded border px-3 py-2" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
          <option value="">כל היחידות</option>
          {board?.units.map((unit) => (
            <option key={unit.id} value={unit.id}>{unit.nameHe}</option>
          ))}
        </select>
        <button className="rounded bg-slate-900 px-3 py-2 text-white" onClick={() => api("/api/v1/schedule", { method: "POST", body: JSON.stringify({ weekStart }) }).then(() => load())}>
          יצירת שבוע
        </button>
        <button
          className="rounded bg-blue-700 px-3 py-2 text-white"
          onClick={() =>
            api("/api/v1/schedule/publish", { method: "POST", body: JSON.stringify({ weekStart }) })
              .then(() => load())
              .catch((err) => setError(err.message))
          }
        >
          פרסום
        </button>
      </div>

      {board?.canEdit && (
        <div className="mb-4 rounded-2xl border bg-white p-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-sm">
              עובד לשיבוץ
              <select className="mt-1 block rounded border px-3 py-2" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
                {board.employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>{employee.fullName}</option>
                ))}
              </select>
            </label>
            <div className="flex max-w-full gap-1 overflow-x-auto pb-1">
              {board.employees.map((employee) => (
                <button
                  key={employee.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/employee-id", employee.id);
                    setEmployeeId(employee.id);
                  }}
                  className={`shrink-0 rounded px-2 py-1 text-sm ${employeeId === employee.id ? "bg-slate-900 text-white" : "bg-slate-50"}`}
                  onClick={() => setEmployeeId(employee.id)}
                >
                  {employee.fullName}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">מבנה יום מתוארך</span>
            <input className="rounded border px-2 py-1" type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
            <button
              className="rounded border px-3 py-1"
              onClick={() => {
                if (!unitId) {
                  setError("בחרו יחידה לפני שינוי מבנה יום.");
                  return;
                }
                api("/api/v1/schedule/structure", {
                  method: "POST",
                  body: JSON.stringify({ unitId, date: selectedDate, structure: "two-twelve" }),
                })
                  .then(() => load())
                  .catch((err) => setError(err.message));
              }}
            >
              12 שעות
            </button>
            <button
              className="rounded border px-3 py-1"
              onClick={() => {
                if (!unitId) {
                  setError("בחרו יחידה לפני שינוי מבנה יום.");
                  return;
                }
                api("/api/v1/schedule/structure", {
                  method: "POST",
                  body: JSON.stringify({ unitId, date: selectedDate, structure: "three-eight" }),
                })
                  .then(() => load())
                  .catch((err) => setError(err.message));
              }}
            >
              חזרה ל־8 שעות
            </button>
            <span className="text-slate-500">מבנה 12 שעות חל על היחידה והיום שנבחרו בלבד.</span>
          </div>
        </div>
      )}

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {notice && <p className="mb-3 text-sm text-amber-700">{notice}</p>}
      <p className="mb-3 text-sm text-slate-500">
        גרסאות שפורסמו: {board?.versions.length ?? 0}
        {board?.versions[0] ? ` · אחרונה ${board.versions[board.versions.length - 1]?.publishedAt}` : ""}
      </p>

      {view === "month" ? (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-7">
          {monthDays.map((date) => {
            const dayShifts = board?.shifts.filter((shift) => shift.startDate === date && !shift.cancelled && (!unitId || shift.unitId === unitId)) ?? [];
            const assigned = dayShifts.filter((shift) => board?.assignments.some((row) => row.shiftId === shift.id)).length;
            return (
              <button
                key={date}
                className="rounded-xl border bg-white p-3 text-right"
                onClick={() => {
                  setSelectedDate(date);
                  setWeekStart(getWeekId(parseISO(date)));
                  setView("day");
                }}
              >
                <p className="font-medium">{date}</p>
                <p className="text-sm text-slate-500">{assigned}/{dayShifts.length} משמרות מאוישות</p>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border bg-slate-50 p-2">יחידה</th>
                {visibleDates.map((date) => (
                  <th key={date} className="border bg-slate-50 p-2">
                    <button onClick={() => { setSelectedDate(date); setView("day"); }}>{date}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {units.map((unit) => (
                <tr key={unit.id}>
                  <td className="border p-2 font-medium">{unit.nameHe}</td>
                  {visibleDates.map((date) => (
                    <td key={date} className="border p-2 align-top">
                      {TYPES.map(([type, label]) => {
                        const shift = board?.shifts.find(
                          (item) => item.unitId === unit.id && item.startDate === date && item.shiftType === type && !item.cancelled,
                        );
                        if (!shift || !board) return null;
                        const assigned = board.assignments.filter((row) => row.shiftId === shift.id);
                        const structure = board.dayStructures.find((item) => item.unitId === unit.id && item.date === date);
                        return (
                          <div
                            key={shift.id}
                            className="mb-2 rounded bg-slate-50 p-2"
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => {
                              event.preventDefault();
                              const dragged = event.dataTransfer.getData("text/employee-id");
                              if (dragged) assign(shift.id, dragged);
                            }}
                          >
                            <div className="font-medium">
                              {label} {shift.startTime}–{shift.endTime}
                              {shift.endTime < shift.startTime ? " · למחרת" : ""}
                              {structure?.structure === "two-twelve" ? " · 12ש׳" : ""}
                            </div>
                            {assigned.length === 0 && <p className="text-xs text-amber-700">חוסר בכוח אדם</p>}
                            {assigned.map((row) => {
                              const employee = board.employees.find((item) => item.id === row.employeeId);
                              return (
                                <button
                                  key={row.id}
                                  className="mt-1 block text-right text-blue-700"
                                  onClick={() =>
                                    api("/api/v1/schedule/unassign", { method: "POST", body: JSON.stringify({ assignmentId: row.id }) }).then(() => load())
                                  }
                                >
                                  {employee?.fullName ?? row.employeeId} · הסרה
                                </button>
                              );
                            })}
                            <button className="mt-1 text-xs text-slate-600" onClick={() => assign(shift.id)}>שיבוץ העובד הנבחר</button>
                            {assigned.length === 0 && (
                              <button
                                className="mt-1 block text-xs text-red-700"
                                onClick={() =>
                                  api("/api/v1/schedule/cancel-shift", { method: "POST", body: JSON.stringify({ shiftId: shift.id }) })
                                    .then(() => load())
                                    .catch((err) => setError(err.message))
                                }
                              >
                                {shift.published ? "ביטול משמרת" : "מחיקת טיוטה"}
                              </button>
                            )}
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
      )}
      <p className="mt-3 text-xs text-slate-400">חלון חילוף תפעולי: 60 דקות, בלי הארכת המשמרת האישית.</p>
    </PageFrame>
  );
}
