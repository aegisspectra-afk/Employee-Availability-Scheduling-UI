"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

export default function Page() {
  const [text, setText] = useState("");
  const [personalPhone, setPersonalPhone] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    api<{ user: { displayName: string; role: string }; employee: { personalPhone: string | null } | null }>("/api/v1/me").then((data) => {
      setText(`${data.user.displayName} · ${data.user.role}`);
      setPersonalPhone(data.employee?.personalPhone ?? "");
    });
  }, []);
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await api("/api/v1/me", { method: "PATCH", body: JSON.stringify({ personalPhone }) });
    setMessage("הפרטים נשמרו.");
  }
  return (
    <PageFrame title="פרופיל">
      <p>{text}</p>
      <form onSubmit={onSubmit} className="mt-4 max-w-sm">
        <label className="block text-sm">
          טלפון אישי
          <input className="mt-1 w-full rounded border px-3 py-2" value={personalPhone} onChange={(e) => setPersonalPhone(e.target.value)} />
        </label>
        <button className="mt-3 rounded bg-slate-900 px-4 py-2 text-white">שמירה</button>
        {message && <p className="mt-2 text-sm text-emerald-700">{message}</p>}
      </form>
    </PageFrame>
  );
}
