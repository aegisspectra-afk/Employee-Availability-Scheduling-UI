"use client";

import { FormEvent, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

export default function Page() {
  const [workDate, setWorkDate] = useState("");
  const [startTime, setStartTime] = useState("05:00");
  const [endTime, setEndTime] = useState("13:00");
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await api("/api/v1/availability", {
      method: "PUT",
      body: JSON.stringify({ windows: [{ workDate, startTime, endTime, status: "available" }] }),
    });
    setMessage("הזמינות נשמרה.");
  }

  return (
    <PageFrame title="זמינות">
      <form onSubmit={onSubmit} className="max-w-md space-y-3">
        <input className="w-full rounded border px-3 py-2" type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} />
        <input className="w-full rounded border px-3 py-2" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        <input className="w-full rounded border px-3 py-2" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        <button className="rounded bg-slate-900 px-4 py-2 text-white">שמירה</button>
        {message && <p className="text-sm text-emerald-700">{message}</p>}
      </form>
    </PageFrame>
  );
}
