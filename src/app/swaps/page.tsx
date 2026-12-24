"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { useSession } from "@/hooks/useSession";

export default function Page() {
  const { user } = useSession();
  const [swaps, setSwaps] = useState<Array<{ id: string; status: string; toEmployeeId: string }>>([]);
  const [assignmentId, setAssignmentId] = useState("");
  const [toEmployeeId, setToEmployeeId] = useState("");
  async function load() {
    const data = await api<{ swaps: typeof swaps }>("/api/v1/swaps");
    setSwaps(data.swaps);
  }
  useEffect(() => {
    load().catch(() => setSwaps([]));
  }, []);
  return (
    <PageFrame title="החלפות משמרת">
      {user?.portal === "employee" && (
        <form
          className="mb-4 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            api("/api/v1/swaps", { method: "POST", body: JSON.stringify({ assignmentId, toEmployeeId }) }).then(load);
          }}
        >
          <input className="rounded border px-3 py-2" placeholder="מזהה שיבוץ" value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)} />
          <input className="rounded border px-3 py-2" placeholder="מזהה עובד מחליף" value={toEmployeeId} onChange={(e) => setToEmployeeId(e.target.value)} />
          <button className="rounded bg-slate-900 px-3 py-2 text-white">בקשת החלפה</button>
        </form>
      )}
      {swaps.map((swap) => (
        <div key={swap.id} className="mb-2 rounded border bg-white p-3">
          <p>{swap.id} · {swap.status}</p>
          {user?.portal === "employee" && swap.status === "pending_peer" && (
            <button className="mt-2 text-blue-700" onClick={() => api("/api/v1/swaps", { method: "PATCH", body: JSON.stringify({ id: swap.id, action: "peer_accept" }) }).then(load)}>אני מוכן להחליף</button>
          )}
          {user?.portal === "management" && swap.status === "pending_manager" && (
            <div className="mt-2 flex gap-2">
              <button onClick={() => api("/api/v1/swaps", { method: "PATCH", body: JSON.stringify({ id: swap.id, action: "approve" }) }).then(load)}>אישור מנהל</button>
              <button onClick={() => api("/api/v1/swaps", { method: "PATCH", body: JSON.stringify({ id: swap.id, action: "reject" }) }).then(load)}>דחייה</button>
            </div>
          )}
        </div>
      ))}
    </PageFrame>
  );
}
