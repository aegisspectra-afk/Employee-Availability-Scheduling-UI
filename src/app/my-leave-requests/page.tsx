"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { LEAVE_KIND_LABELS, LEAVE_STATUS_LABELS, formatWhen, labelOf } from "@/components/personnel/labels";

export default function Page() {
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [kind, setKind] = useState("annual");
  const [allDay, setAllDay] = useState(true);
  const [rows, setRows] = useState<Array<{ id: string; kind: string; startsAt: string; endsAt: string; status: string }>>([]);
  const [balance, setBalance] = useState("");
  async function load() {
    const data = await api<{
      leave: typeof rows;
      balances: Array<{ reason: string | null }>;
    }>("/api/v1/leave");
    setRows(data.leave);
    setBalance(data.balances[0]?.reason ?? "");
  }
  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await api("/api/v1/leave", { method: "POST", body: JSON.stringify({ startsAt, endsAt, kind, allDay }) });
    await load();
  }
  return (
    <PageFrame title="בקשות חופשה">
      {balance && <p className="mb-3 text-sm text-slate-500">{balance}</p>}
      <form onSubmit={onSubmit} className="mb-4 flex flex-wrap gap-2">
        <select className="rounded border px-3 py-2" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="annual">חופשה שנתית</option>
          <option value="sick">מחלה</option>
          <option value="reserve">מילואים</option>
          <option value="holiday">חג</option>
          <option value="other">היעדרות</option>
        </select>
        <input className="rounded border px-3 py-2" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        <input className="rounded border px-3 py-2" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
          יום מלא
        </label>
        <button className="rounded bg-slate-900 px-3 py-2 text-white">הגשה</button>
      </form>
      <ul>{rows.map((row) => <li key={row.id}>{labelOf(LEAVE_KIND_LABELS, row.kind)} · {formatWhen(row.startsAt)} עד {formatWhen(row.endsAt)} · {labelOf(LEAVE_STATUS_LABELS, row.status)}</li>)}</ul>
    </PageFrame>
  );
}
