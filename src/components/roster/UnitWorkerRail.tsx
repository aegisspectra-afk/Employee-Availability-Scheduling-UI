"use client";

import { Search } from "lucide-react";
import { searchWorkers } from "@/lib/roster/derived";
import { WORKERS_PENDING_MESSAGE } from "@/lib/roster/constants";
import type { Worker } from "@/lib/roster/types";

type UnitWorkerRailProps = {
  bodyName: string;
  workers: Worker[];
  query: string;
  onQueryChange: (query: string) => void;
};

export function UnitWorkerRail({
  bodyName,
  workers,
  query,
  onQueryChange,
}: UnitWorkerRailProps) {
  const visible = searchWorkers(workers, query);
  const pending = workers.length === 0;

  return (
    <aside
      aria-label="עובדי היחידה הנבחרת"
      className="flex h-full min-h-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="border-b border-slate-100 px-3 py-3">
        <h2 className="text-sm font-bold text-slate-900">עובדי היחידה הנבחרת</h2>
        <p className="mt-0.5 text-xs text-slate-500">{bodyName}</p>
        <label className="relative mt-2 block">
          <span className="sr-only">חיפוש עובד לפי שם</span>
          <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="חיפוש עובד לפי שם"
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-8 pl-3 text-xs text-slate-800"
          />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {pending ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-600">
            {WORKERS_PENDING_MESSAGE}
          </p>
        ) : visible.length === 0 ? (
          <p className="text-sm text-slate-500">לא נמצאו עובדים לחיפוש זה.</p>
        ) : (
          <ul className="space-y-2">
            {visible.map((worker) => (
              <li
                key={worker.id}
                className="rounded-xl border border-slate-100 px-3 py-2 text-sm font-medium text-slate-800"
              >
                {worker.displayName}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
