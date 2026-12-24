"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

export default function Page() {
  const [data, setData] = useState<{ laborRules: Record<string, string | number>; audit: Array<{ at: string; action: string; detail: string }> } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<NonNullable<typeof data>>("/api/v1/audit").then(setData).catch((err) => setError(err.message));
  }, []);
  return (
    <PageFrame title="ניהול מערכת וחוקי עבודה">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {data && (
        <>
          <pre className="rounded bg-slate-50 p-3 text-sm">{JSON.stringify(data.laborRules, null, 2)}</pre>
          <h2 className="mt-4 font-semibold">יומן ביקורת</h2>
          <ul className="text-sm">
            {data.audit.map((row) => (
              <li key={row.at + row.action}>{row.at} · {row.action} · {row.detail}</li>
            ))}
          </ul>
        </>
      )}
    </PageFrame>
  );
}
