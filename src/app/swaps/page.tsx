"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { useSession } from "@/hooks/useSession";
import { SWAP_STATUS_LABELS, labelOf } from "@/components/personnel/labels";

type Swap = {
  id: string;
  status: string;
  fromName: string;
  toName: string;
  shiftLabel: string;
  toEmployeeId: string;
};

export default function Page() {
  const { user } = useSession();
  const [swaps, setSwaps] = useState<Swap[]>([]);
  const [assignments, setAssignments] = useState<Array<{ id: string; label: string }>>([]);
  const [colleagues, setColleagues] = useState<Array<{ id: string; fullName: string }>>([]);
  const [assignmentId, setAssignmentId] = useState("");
  const [toEmployeeId, setToEmployeeId] = useState("");
  const [error, setError] = useState("");
  async function load() {
    const data = await api<{
      swaps: Swap[];
      assignments: Array<{ id: string; label: string }>;
      colleagues: Array<{ id: string; fullName: string }>;
    }>("/api/v1/swaps");
    setSwaps(data.swaps);
    setAssignments(data.assignments);
    setColleagues(data.colleagues);
    if (!assignmentId && data.assignments[0]) setAssignmentId(data.assignments[0].id);
    if (!toEmployeeId && data.colleagues[0]) setToEmployeeId(data.colleagues[0].id);
  }
  useEffect(() => {
    load().catch(() => setSwaps([]));
  }, []);
  return (
    <PageFrame title="החלפות משמרת">
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {user?.portal === "employee" && (
        <form
          className="mb-4 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            api("/api/v1/swaps", { method: "POST", body: JSON.stringify({ assignmentId, toEmployeeId }) })
              .then(load)
              .catch((err) => setError(err.message));
          }}
        >
          <select className="rounded border px-3 py-2" value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)}>
            {assignments.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
          </select>
          <select className="rounded border px-3 py-2" value={toEmployeeId} onChange={(e) => setToEmployeeId(e.target.value)}>
            {colleagues.map((row) => <option key={row.id} value={row.id}>{row.fullName}</option>)}
          </select>
          <button className="rounded bg-slate-900 px-3 py-2 text-white">בקשת החלפה</button>
        </form>
      )}
      {swaps.map((swap) => (
        <div key={swap.id} className="mb-2 rounded border bg-white p-3">
          <p>{swap.fromName} אל {swap.toName} · {swap.shiftLabel} · {labelOf(SWAP_STATUS_LABELS, swap.status)}</p>
          {user?.portal === "employee" && swap.status === "pending_peer" && swap.toEmployeeId === user.employeeId && (
            <button className="mt-2 text-blue-700" onClick={() => api("/api/v1/swaps", { method: "PATCH", body: JSON.stringify({ id: swap.id, action: "peer_accept" }) }).then(load)}>אני מוכן להחליף</button>
          )}
          {user?.portal === "management" && swap.status === "pending_manager" && (
            <div className="mt-2 flex gap-2">
              <button onClick={() => api("/api/v1/swaps", { method: "PATCH", body: JSON.stringify({ id: swap.id, action: "approve" }) }).then(load).catch((err) => setError(err.message))}>אישור מנהל</button>
              <button onClick={() => api("/api/v1/swaps", { method: "PATCH", body: JSON.stringify({ id: swap.id, action: "reject" }) }).then(load)}>דחייה</button>
            </div>
          )}
        </div>
      ))}
    </PageFrame>
  );
}
