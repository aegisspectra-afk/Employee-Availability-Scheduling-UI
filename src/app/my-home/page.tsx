"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { getWeekId } from "@/lib/week-utils";
import { formatWhen } from "@/components/personnel/labels";

export default function Page() {
  const [name, setName] = useState("");
  const [nextShift, setNextShift] = useState("");
  const [notes, setNotes] = useState<Array<{ id: string; title: string; body: string; read: boolean }>>([]);

  useEffect(() => {
    api<{ employee: { fullName: string } | null }>("/api/v1/me").then((data) => setName(data.employee?.fullName ?? ""));
    api<{ shifts: Array<{ startDate: string; startTime: string; endTime: string }> }>(`/api/v1/schedule?weekStart=${getWeekId()}`)
      .then((data) => {
        const first = data.shifts[0];
        setNextShift(first ? `${formatWhen(first.startDate)} ${first.startTime}–${first.endTime}` : "");
      })
      .catch(() => setNextShift(""));
    api<{ notifications: typeof notes }>("/api/v1/notifications").then((data) => setNotes(data.notifications)).catch(() => setNotes([]));
  }, []);

  return (
    <PageFrame title="בית">
      <p>שלום {name || "עובד"}.</p>
      <p className="mt-2 text-sm text-slate-500">
        {nextShift ? `המשמרת הבאה שפורסמה: ${nextShift}` : "אין משמרת שפורסמה השבוע."}
      </p>
      <h2 className="mt-4 font-semibold">הודעות</h2>
      {notes.length === 0 && <p className="text-sm text-slate-500">אין הודעות.</p>}
      <ul className="text-sm">
        {notes.map((note) => (
          <li key={note.id} className={note.read ? "text-slate-500" : "font-medium"}>
            {note.title}: {note.body}
          </li>
        ))}
      </ul>
      <button className="mt-3 text-sm text-blue-700" onClick={() => api("/api/v1/notifications", { method: "PATCH" }).then(() => setNotes((rows) => rows.map((row) => ({ ...row, read: true }))))}>
        סימון כנקראו
      </button>
    </PageFrame>
  );
}
