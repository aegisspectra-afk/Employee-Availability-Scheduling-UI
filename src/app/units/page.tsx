"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

export default function Page() {
  const [units, setUnits] = useState<Array<{ id: string; nameHe: string; operationalAddress: string | null }>>([]);
  const [note, setNote] = useState("");
  async function load() {
    const data = await api<{ units: typeof units; vehiclesNote: string }>("/api/v1/units");
    setUnits(data.units);
    setNote(data.vehiclesNote);
  }
  useEffect(() => {
    load().catch(() => setUnits([]));
  }, []);
  return (
    <PageFrame title="יחידות וניידות">
      <p className="mb-3 text-sm text-slate-500">תשע יחידות ארגון 45. כתובת מבצעית תופיע רק אחרי שתוזן. {note}</p>
      <div className="grid gap-3 md:grid-cols-3">
        {units.map((unit) => (
          <form
            key={unit.id}
            className="rounded-2xl border bg-white p-4"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const value = (form.elements.namedItem("address") as HTMLInputElement).value;
              api("/api/v1/units", { method: "PATCH", body: JSON.stringify({ unitId: unit.id, operationalAddress: value }) }).then(load);
            }}
          >
            <p className="font-semibold">{unit.nameHe}</p>
            <input name="address" className="mt-2 w-full rounded border px-3 py-2" defaultValue={unit.operationalAddress ?? ""} placeholder="כתובת מבצעית" />
            <button className="mt-2 text-sm text-blue-700">שמירת כתובת</button>
          </form>
        ))}
      </div>
    </PageFrame>
  );
}
