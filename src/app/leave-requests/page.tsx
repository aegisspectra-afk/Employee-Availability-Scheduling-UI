"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { LEAVE_KIND_LABELS, LEAVE_STATUS_LABELS, formatWhen, labelOf } from "@/components/personnel/labels";

type Leave = {
  id: string;
  employeeName: string;
  kind: string;
  startsAt: string;
  endsAt: string;
  status: string;
  homeUnitId: string | null;
  decidedBy: string | null;
};

export default function Page() {
  const [rows, setRows] = useState<Leave[]>([]);
  const [balances, setBalances] = useState<Array<{ fullName: string; reason: string | null }>>([]);
  const [units, setUnits] = useState<Array<{ id: string; nameHe: string }>>([]);
  async function load() {
    const data = await api<{ leave: Leave[]; balances: typeof balances; units: typeof units }>("/api/v1/leave");
    setRows(data.leave);
    setBalances(data.balances);
    setUnits(data.units);
  }
  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);
  return (
    <PageFrame title="חופשות והיעדרויות">
      <p className="mb-3 text-sm text-slate-500">יתרות לא מחושבות עד שדות ההעסקה מולאו, וגם אז הזכאות ממתינה לאימות ההסדר. לא מומצאת יתרה.</p>
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.id} className="flex flex-wrap items-center justify-between rounded-xl border bg-white p-3">
            <div>
              <p className="font-medium">{row.employeeName}</p>
              <p className="text-sm text-slate-500">{labelOf(LEAVE_KIND_LABELS, row.kind)} · {formatWhen(row.startsAt)} עד {formatWhen(row.endsAt)} · {labelOf(LEAVE_STATUS_LABELS, row.status)}</p>
              {row.decidedBy && <p className="text-xs text-slate-400">הוחלט על ידי {row.decidedBy}</p>}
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
      <h2 className="mt-6 font-semibold">לוח היעדרויות לפי יחידה</h2>
      {units.map((unit) => (
        <div key={unit.id} className="mt-2 rounded-xl border bg-white p-3 text-sm">
          <p className="font-medium">{unit.nameHe}</p>
          {rows.filter((row) => row.homeUnitId === unit.id && row.status === "approved").map((row) => (
            <p key={row.id}>{row.employeeName} · {formatWhen(row.startsAt)} עד {formatWhen(row.endsAt)}</p>
          ))}
        </div>
      ))}
      <h2 className="mt-6 font-semibold">יתרות</h2>
      <ul className="text-sm">
        {balances.map((row) => (
          <li key={row.fullName}>{row.fullName}: {row.reason}</li>
        ))}
      </ul>
    </PageFrame>
  );
}
