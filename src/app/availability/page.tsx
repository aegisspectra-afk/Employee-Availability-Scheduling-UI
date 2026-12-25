"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { AVAILABILITY_STATUS_LABELS, formatWhen, labelOf } from "@/components/personnel/labels";

type WindowRow = {
  id: string;
  workDate: string;
  startTime: string;
  endTime: string;
  status: string;
  note: string | null;
};

export default function Page() {
  const [workDate, setWorkDate] = useState("");
  const [startTime, setStartTime] = useState("05:00");
  const [endTime, setEndTime] = useState("13:00");
  const [status, setStatus] = useState<"available" | "preferred" | "unavailable">("available");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<WindowRow[]>([]);
  const [message, setMessage] = useState("");

  async function load() {
    const data = await api<{ availability: WindowRow[] }>("/api/v1/availability");
    setRows(data.availability);
  }

  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const windows = [
      ...rows
        .filter((row) => row.status !== "approved_constraint")
        .map((row) => ({
          workDate: row.workDate,
          startTime: row.startTime,
          endTime: row.endTime,
          status: row.status as "available" | "preferred" | "unavailable",
          note: row.note ?? undefined,
        })),
      { workDate, startTime, endTime, status, note },
    ];
    await api("/api/v1/availability", { method: "PUT", body: JSON.stringify({ windows }) });
    setMessage("הזמינות נשמרה.");
    await load();
  }

  return (
    <PageFrame title="זמינות">
      <p className="mb-3 text-sm text-slate-500">הגשה חסרה אינה אי־זמינות. מגבלה מאושרת נשמרת בנפרד מהבקשה שלך.</p>
      <form onSubmit={onSubmit} className="max-w-md space-y-3">
        <input className="w-full rounded border px-3 py-2" type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} />
        <input className="w-full rounded border px-3 py-2" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        <input className="w-full rounded border px-3 py-2" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        <select className="w-full rounded border px-3 py-2" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="available">זמין</option>
          <option value="preferred">מועדף</option>
          <option value="unavailable">לא זמין</option>
        </select>
        <input className="w-full rounded border px-3 py-2" placeholder="הערה" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="rounded bg-slate-900 px-4 py-2 text-white">שמירה</button>
        {message && <p className="text-sm text-emerald-700">{message}</p>}
      </form>
      <ul className="mt-4 text-sm">
        {rows.map((row) => (
          <li key={row.id}>{formatWhen(row.workDate)} · {row.startTime}–{row.endTime} · {labelOf(AVAILABILITY_STATUS_LABELS, row.status)}{row.note ? ` · ${row.note}` : ""}</li>
        ))}
      </ul>
    </PageFrame>
  );
}
