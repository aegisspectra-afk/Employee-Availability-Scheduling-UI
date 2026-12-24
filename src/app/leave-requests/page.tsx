"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

type Leave = { id: string; employeeName: string; kind: string; startsAt: string; endsAt: string; status: string };

export default function Page() {
  const [rows, setRows] = useState<Leave[]>([]);
  async function load() {
    const data = await api<{ leave: Leave[] }>("/api/v1/leave");
    setRows(data.leave);
  }
  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);
  return (
    <PageFrame title="חופשות והיעדרויות">
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.id} className="flex flex-wrap items-center justify-between rounded-xl border bg-white p-3">
            <div>
              <p className="font-medium">{row.employeeName}</p>
              <p className="text-sm text-slate-500">{row.kind} · {row.startsAt} → {row.endsAt} · {row.status}</p>
            </div>
            {row.status === "pending" && (
              <div className="flex gap-2">
                <button className="rounded bg-emerald-700 px-3 py-1 text-white" onClick={() => api("/api/v1/leave", { method: "PATCH", body: JSON.stringify({ id: row.id, status: "approved" }) }).then(load)}>אישור</button>
                <button className="rounded bg-slate-200 px-3 py-1" onClick={() => api("/api/v1/leave", { method: "PATCH", body: JSON.stringify({ id: row.id, status: "rejected" }) }).then(load)}>דחייה</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </PageFrame>
  );
}
