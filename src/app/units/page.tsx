"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

export default function Page() {
  const [units, setUnits] = useState<Array<{ id: string; nameHe: string; operationalAddress: string | null }>>([]);
  useEffect(() => {
    api<{ units: typeof units }>("/api/v1/units").then((data) => setUnits(data.units)).catch(() => setUnits([]));
  }, []);
  return (
    <PageFrame title="יחידות וניידות">
      <p className="mb-3 text-sm text-slate-500">תשע יחידות ארגון 45. כתובת מבצעית תופיע רק אחרי שתוזן. לא הומצאו ניידות.</p>
      <div className="grid gap-3 md:grid-cols-3">
        {units.map((unit) => (
          <div key={unit.id} className="rounded-2xl border bg-white p-4">
            <p className="font-semibold">{unit.nameHe}</p>
            <p className="mt-2 text-sm text-slate-500">{unit.operationalAddress ?? "כתובת מבצעית טרם הוזנה"}</p>
          </div>
        ))}
      </div>
    </PageFrame>
  );
}
