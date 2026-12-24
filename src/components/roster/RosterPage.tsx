"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Search } from "lucide-react";
import { useRoster } from "@/hooks/useRoster";
import { AppNav } from "@/components/layout/AppNav";
import { WeekSelector } from "@/components/availability/WeekSelector";
import { Toast } from "@/components/availability/Toast";
import { RangeToggle, RANGE_SIZE, type BoardRange } from "@/components/schedule/RangeToggle";
import { getWeekId } from "@/lib/week-utils";
import { plannedHoursForWeek } from "@/lib/roster/derived";
import { WORKERS_PENDING_MESSAGE } from "@/lib/roster/constants";
import { sortedActiveUnits } from "@/lib/roster/catalog";
import type { ShiftInstance } from "@/lib/roster/types";
import { BlockedAssignmentDialog } from "./BlockedAssignmentDialog";
import { PlannedHoursPanel } from "./PlannedHoursPanel";
import { RosterBoard } from "./RosterBoard";
import { ShiftDialog, type ShiftDialogValue } from "./ShiftDialog";

type CreateTarget = { unitId: string; startDate: string };
type AssignTarget = {
  action: "add" | "move" | "remove";
  instance: ShiftInstance;
};

function subscribeViewport(onStoreChange: () => void) {
  window.addEventListener("resize", onStoreChange);
  return () => window.removeEventListener("resize", onStoreChange);
}

function viewportWidth() {
  return window.innerWidth;
}

function serverViewportWidth() {
  return 1280;
}

function RosterSkeleton() {
  return (
    <div className="min-h-screen bg-[image:var(--page-gradient)]">
      <div className="mx-auto max-w-7xl animate-pulse space-y-4 px-4 py-6">
        <div className="h-12 rounded-xl bg-slate-200/70" />
        <div className="h-96 rounded-2xl bg-slate-200/70" />
      </div>
    </div>
  );
}

const ACTION_LABELS = {
  add: "הוספת עובד",
  move: "העברת עובד",
  remove: "הסרת עובד",
} as const;

export function RosterPage() {
  const {
    isHydrated,
    state,
    weekId,
    derived,
    goToWeek,
    goToCurrentWeek,
    applyTemplates,
    createShift,
    editShift,
    cancelShift,
  } = useRoster();

  const width = useSyncExternalStore(
    subscribeViewport,
    viewportWidth,
    serverViewportWidth,
  );
  const defaultRange: BoardRange =
    width < 640 ? "day" : width < 1024 ? "3days" : "week";
  const [rangeOverride, setRangeOverride] = useState<BoardRange | null>(null);
  const range = rangeOverride ?? defaultRange;
  const [startDay, setStartDay] = useState(0);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [createTarget, setCreateTarget] = useState<CreateTarget | null>(null);
  const [editTarget, setEditTarget] = useState<ShiftInstance | null>(null);
  const [assignTarget, setAssignTarget] = useState<AssignTarget | null>(null);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const changeRange = useCallback(
    (next: BoardRange) => {
      const size = RANGE_SIZE[next];
      const todayIndex = weekId === getWeekId() ? new Date().getDay() : 0;
      setRangeOverride(next);
      setStartDay(Math.min(todayIndex, 7 - size));
    },
    [weekId],
  );

  const moveWindow = useCallback(
    (direction: 1 | -1) => {
      const size = RANGE_SIZE[range];
      const next = startDay + direction * size;
      if (next < 0) {
        goToWeek(-1);
        setStartDay(7 - size);
      } else if (next > 7 - size) {
        if (startDay === 7 - size) {
          goToWeek(1);
          setStartDay(0);
        } else {
          setStartDay(7 - size);
        }
      } else {
        setStartDay(next);
      }
    },
    [range, startDay, goToWeek],
  );

  const unitName = useCallback(
    (unitId: string) =>
      state?.units.find((unit) => unit.id === unitId)?.nameHe ?? unitId,
    [state],
  );

  const plannedHours = useMemo(
    () => (state && weekId ? plannedHoursForWeek(state, weekId) : []),
    [state, weekId],
  );

  if (!isHydrated || !state || !weekId || !derived) return <RosterSkeleton />;

  const size = RANGE_SIZE[range];
  const firstDay = Math.min(startDay, 7 - size);
  const visibleDays = Array.from({ length: size }, (_, i) => firstDay + i);
  const isCurrentWeek = weekId === getWeekId();
  const workersPending = state.workers.length === 0;

  return (
    <div className="min-h-screen bg-[image:var(--page-gradient)] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl space-y-2.5 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-[11px] font-bold tracking-tight text-white"
                aria-label="לוגו G1"
              >
                G1
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  סידור עבודה
                </h1>
                <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                  טיוטה מקומית
                </span>
              </div>
            </div>
            <AppNav />
          </div>

          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <WeekSelector
                weekId={weekId}
                onPrev={() => goToWeek(-1)}
                onNext={() => goToWeek(1)}
              />
              {!isCurrentWeek && (
                <button
                  type="button"
                  onClick={goToCurrentWeek}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  לשבוע הנוכחי
                </button>
              )}
              <RangeToggle
                range={range}
                onRangeChange={changeRange}
                onPrevWindow={() => moveWindow(-1)}
                onNextWindow={() => moveWindow(1)}
              />
            </div>

            <label className="relative block min-w-[12rem] flex-1 lg:max-w-xs">
              <span className="sr-only">חיפוש עובד לפי שם</span>
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="חיפוש עובד לפי שם"
                disabled={workersPending}
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-8 pl-3 text-xs text-slate-800 disabled:bg-slate-50 disabled:text-slate-400"
              />
            </label>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        <div className="space-y-4">
          <section
            aria-label="מצב סידור"
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
          >
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <p>
                <span className="font-bold text-orange-700">{derived.shortages.length}</span>
                {" "}
                משמרות בחוסר
              </p>
              <p>
                <span className="font-bold text-rose-700">{derived.doubleBookings.length}</span>
                {" "}
                חפיפות או שיבוץ כפול
              </p>
              {derived.undefinedHours.length > 0 && (
                <p className="font-medium text-amber-800">
                  ג״ד 5: שעות שבת טרם הוגדרו
                </p>
              )}
            </div>
            {workersPending && (
              <p className="mt-2 text-xs text-slate-500">{WORKERS_PENDING_MESSAGE}</p>
            )}
            {derived.missingTemplateShifts.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <p className="text-xs text-slate-600">
                  חסרות {derived.missingTemplateShifts.length} משמרות מתבנית פעילה.
                  החלה על שבוע שכבר נבנה דורשת פעולה מפורשת.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    applyTemplates();
                    setToast("התבניות הוחלו על השבוע");
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  החלת תבניות על השבוע
                </button>
              </div>
            )}
          </section>

          <RosterBoard
            weekId={weekId}
            state={state}
            derived={derived}
            visibleDays={visibleDays}
            onCreate={(unitId, startDate) => setCreateTarget({ unitId, startDate })}
            onEdit={setEditTarget}
            onAssignAction={(action, instance) => setAssignTarget({ action, instance })}
          />

          <PlannedHoursPanel
            workers={state.workers}
            query={query}
            plannedHours={plannedHours}
          />

          <footer className="pb-8 text-center text-xs text-slate-400">
            {sortedActiveUnits(state.units).length} יחידות · שמירה מקומית בדפדפן · אין שיבוץ אוטומטי
          </footer>
        </div>
      </main>

      {createTarget && (
        <ShiftDialog
          mode="create"
          unitName={unitName(createTarget.unitId)}
          startDate={createTarget.startDate}
          unitId={createTarget.unitId}
          templates={state.templates}
          onClose={() => setCreateTarget(null)}
          onSave={(value: ShiftDialogValue) => {
            const error = createShift({ ...createTarget, ...value });
            if (error) {
              setToast(error);
              return;
            }
            setCreateTarget(null);
            setToast("המשמרת נוספה לתאריך זה");
          }}
        />
      )}

      {editTarget && (
        <ShiftDialog
          mode="edit"
          unitName={unitName(editTarget.unitId)}
          startDate={editTarget.startDate}
          instance={editTarget}
          onClose={() => setEditTarget(null)}
          onSave={(value: ShiftDialogValue) => {
            const error = editShift(editTarget.id, value);
            if (error) {
              setToast(error);
              return;
            }
            setEditTarget(null);
            setToast("שעות המשמרת עודכנו לתאריך זה בלבד");
          }}
          onCancelShift={() => {
            const error = cancelShift(editTarget.id);
            if (error) {
              setToast(error);
              return;
            }
            setEditTarget(null);
            setToast("המשמרת בוטלה בתאריך זה");
          }}
        />
      )}

      {assignTarget && (
        <BlockedAssignmentDialog
          actionLabel={ACTION_LABELS[assignTarget.action]}
          onClose={() => setAssignTarget(null)}
        />
      )}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
