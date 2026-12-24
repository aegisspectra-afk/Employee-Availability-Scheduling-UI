"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

export default function Page() {
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [rows, setRows] = useState<Array<{ id: string; startsAt: string; endsAt: string; status: string }>>([]);
  async function load() {
    const data = await api<{ leave: typeof rows }>("/api/v1/leave");
    setRows(data.leave);
  }
  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await api("/api/v1/leave", { method: "POST", body: JSON.stringify({ startsAt, endsAt, kind: "annual", allDay: true }) });
    await load();
  }
  return (
    <PageFrame title="בקשות חופשה">
      <form onSubmit={onSubmit} className="mb-4 flex flex-wrap gap-2">
        <input className="rounded border px-3 py-2" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        <input className="rounded border px-3 py-2" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        <button className="rounded bg-slate-900 px-3 py-2 text-white">הגשה</button>
      </form>
      <ul>{rows.map((row) => <li key={row.id}>{row.startsAt} → {row.endsAt} · {row.status}</li>)}</ul>
    </PageFrame>
  );
}
