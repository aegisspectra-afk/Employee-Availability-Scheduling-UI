"use client";

import { Search } from "lucide-react";
import { plannedHoursForWorker, searchWorkers } from "@/lib/roster/derived";
import { formatDurationHours } from "@/lib/roster/time";
import type { RosterState, Worker } from "@/lib/roster/types";

export type WorkerFilter = "all" | "unassigned" | "assigned";

type UnitWorkerRailProps = {
  bodyName: string;
  state: RosterState;
  weekId: string;
  query: string;
  filter: WorkerFilter;
  onQueryChange: (query: string) => void;
  onFilterChange: (filter: WorkerFilter) => void;
  onOpenWorker: (workerId: string) => void;
  onSaveProfile: (workerId: string, patch: { role: string; unit: string }) => void;
  scrollable?: boolean;
};

const FILTERS: Array<{ id: WorkerFilter; label: string }> = [
  { id: "all", label: "הכל" },
  { id: "unassigned", label: "לא משובצים" },
  { id: "assigned", label: "משובצים" },
];

function WorkerCard({
  worker,
  hours,
  assigned,
  onOpenWorker,
  onSaveProfile,
}: {
  worker: Worker;
  hours: number;
  assigned: boolean;
  onOpenWorker: (workerId: string) => void;
  onSaveProfile: (workerId: string, patch: { role: string; unit: string }) => void;
}) {
  return (
    <li>
      <article
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData("text/worker-id", worker.id);
          event.dataTransfer.effectAllowed = "copy";
        }}
        className="rounded-xl border border-slate-100 bg-white px-2 py-2"
      >
        <button
          type="button"
          onClick={() => onOpenWorker(worker.id)}
          className="w-full break-words text-right text-sm font-medium leading-5 text-slate-800"
        >
          {worker.displayName}
        </button>
        <p className="mt-1 text-[11px] text-slate-500">
          {assigned ? "משובץ" : "פנוי"} · {formatDurationHours(hours)} שע׳
        </p>
        <label className="mt-1 block text-[10px] text-slate-500">
          תפקיד
          <input
            value={worker.role}
            onChange={(event) =>
              onSaveProfile(worker.id, { role: event.target.value, unit: worker.unit })
            }
            className="mt-0.5 w-full rounded-md border border-slate-200 px-1.5 py-1 text-xs text-slate-800"
          />
        </label>
        <label className="mt-1 block text-[10px] text-slate-500">
          יחידה
          <input
            value={worker.unit}
            onChange={(event) =>
              onSaveProfile(worker.id, { role: worker.role, unit: event.target.value })
            }
            className="mt-0.5 w-full rounded-md border border-slate-200 px-1.5 py-1 text-xs text-slate-800"
          />
        </label>
      </article>
    </li>
  );
}

export function UnitWorkerRail({
  bodyName,
  state,
  weekId,
  query,
  filter,
  onQueryChange,
  onFilterChange,
  onOpenWorker,
  onSaveProfile,
  scrollable = false,
}: UnitWorkerRailProps) {
  const searched = searchWorkers(state.workers, query);
  const visible = searched.filter((worker) => {
    const planned = plannedHoursForWorker(state, worker.id, weekId);
    if (filter === "assigned") return planned.shiftCount > 0;
    if (filter === "unassigned") return planned.shiftCount === 0;
    return true;
  });

  return (
    <aside
      aria-label="עובדי היחידה הנבחרת"
      className={[
        "rounded-2xl border border-slate-200 bg-white shadow-sm",
        scrollable ? "flex h-full max-h-full min-h-0 flex-col overflow-hidden" : "",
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
        <div className="mt-2 flex flex-wrap gap-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onFilterChange(item.id)}
              aria-pressed={filter === item.id}
              className={[
                "rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
                filter === item.id
                  ? "border-slate-800 bg-slate-800 text-white"
                  : "border-slate-200 bg-white text-slate-700",
              ].join(" ")}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div
        className={[
          "px-3 py-3",
          scrollable ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : "",
        ].join(" ")}
      >
        {visible.length === 0 ? (
          <p className="text-sm text-slate-500">לא נמצאו עובדים לסינון זה.</p>
        ) : (
          <ul className="space-y-2">
            {visible.map((worker) => {
              const planned = plannedHoursForWorker(state, worker.id, weekId);
              return (
                <WorkerCard
                  key={worker.id}
                  worker={worker}
                  hours={planned.hours}
                  assigned={planned.shiftCount > 0}
                  onOpenWorker={onOpenWorker}
                  onSaveProfile={onSaveProfile}
                />
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
