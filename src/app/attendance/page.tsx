"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { useSession } from "@/hooks/useSession";

export default function Page() {
  const { user } = useSession();
  const [rows, setRows] = useState<Array<{ id: string; shiftId: string; overtimeMinutes: number; lateMinutes: number }>>([]);
  const [shiftId, setShiftId] = useState("");
  async function load() {
    const data = await api<{ attendance: typeof rows }>("/api/v1/attendance");
    setRows(data.attendance);
  }
  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);
  return (
    <PageFrame title="נוכחות ושעות עבודה">
      {user?.portal === "employee" && (
        <form
          className="mb-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            api("/api/v1/attendance", { method: "POST", body: JSON.stringify({ shiftId, actualStart: new Date().toISOString() }) }).then(load);
          }}
        >
          <input className="rounded border px-3 py-2" placeholder="מזהה משמרת" value={shiftId} onChange={(e) => setShiftId(e.target.value)} />
          <button className="rounded bg-slate-900 px-3 py-2 text-white">דיווח נוכחות</button>
        </form>
      )}
      <ul className="text-sm">
        {rows.map((row) => (
          <li key={row.id}>{row.shiftId} · איחור {row.lateMinutes} · נוספות {row.overtimeMinutes}</li>
        ))}
      </ul>
    </PageFrame>
  );
}
