"use client";

import { Search } from "lucide-react";
import { searchWorkers } from "@/lib/roster/derived";
import type { Worker } from "@/lib/roster/types";

type UnitWorkerRailProps = {
  bodyName: string;
  workers: Worker[];
  query: string;
  onQueryChange: (query: string) => void;
  onOpenWorker: (workerId: string) => void;
  scrollable?: boolean;
};

export function UnitWorkerRail({
  bodyName,
  workers,
  query,
  onQueryChange,
  onOpenWorker,
  scrollable = false,
}: UnitWorkerRailProps) {
  const visible = searchWorkers(workers, query);

  return (
    <aside
      aria-label="עובדי היחידה הנבחרת"
      className={[
        "rounded-2xl border border-slate-200 bg-white shadow-sm",
        scrollable ? "flex h-full min-h-0 flex-col overflow-hidden" : "",
      ].join(" ")}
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
      <div
        className={[
          "px-3 py-3",
          scrollable ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : "",
        ].join(" ")}
      >
        {visible.length === 0 ? (
          <p className="text-sm text-slate-500">לא נמצאו עובדים לחיפוש זה.</p>
        ) : (
          <ul className="space-y-2">
            {visible.map((worker) => (
              <li key={worker.id}>
                <button
                  type="button"
                  onClick={() => onOpenWorker(worker.id)}
                  className="w-full break-words rounded-xl border border-slate-100 bg-white px-2 py-2 text-right text-sm font-medium leading-5 text-slate-800 hover:border-blue-200"
                >
                  {worker.displayName}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
