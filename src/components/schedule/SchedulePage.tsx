"use client";

import { useCallback, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useSchedule } from "@/hooks/useSchedule";
import { AppNav } from "@/components/layout/AppNav";
import { WeekSelector } from "@/components/availability/WeekSelector";
import { Toast } from "@/components/availability/Toast";
import { FIT_LEVEL_LABELS, SCHEDULE_TITLE } from "@/lib/scheduling/constants";
import type { ChangeNotice } from "@/lib/scheduling/service";
import type { FitLevel, ShiftSlot } from "@/lib/scheduling/types";
import { getWeekId } from "@/lib/week-utils";
import { AssignmentDialog } from "./AssignmentDialog";
import { ChangeNoticeToast } from "./ChangeNoticeToast";
import { RangeToggle, RANGE_SIZE, type BoardRange } from "./RangeToggle";
import { WeekBoard } from "./WeekBoard";
import { LEVEL_STYLES } from "./status";

const LEGEND_LEVELS: FitLevel[] = ["green", "orange", "red", "grey"];

function ScheduleSkeleton() {
  return (
    <div className="min-h-screen bg-[image:var(--page-gradient)]">
      <div className="mx-auto max-w-7xl animate-pulse space-y-4 px-4 py-6">
        <div className="h-12 rounded-xl bg-slate-200/70" />
        <div className="h-96 rounded-2xl bg-slate-200/70" />
      </div>
    </div>
  );
}

export function SchedulePage() {
  const {
    isHydrated,
    state,
    weekId,
    weekClosed,
    goToWeek,
    goToCurrentWeek,
    confirmAssignment,
    resetSchedule,
    getAssignmentFit,
  } = useSchedule();

  const [range, setRange] = useState<BoardRange>("week");
  const [startDay, setStartDay] = useState(0);
  const [slot, setSlot] = useState<ShiftSlot | null>(null);
  const [notice, setNotice] = useState<ChangeNotice | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const handleSlotClick = useCallback(
    (next: ShiftSlot) => {
      if (weekClosed) {
        setToast("שבוע שהסתיים — לצפייה בלבד");
        return;
      }
      setSlot(next);
    },
    [weekClosed],
  );

  const handleConfirm = useCallback(
    (employeeId: string | null, approved: boolean) => {
      if (!slot) return;
      const result = confirmAssignment(slot, employeeId, approved);
      if (!result.ok) {
        setToast(result.error);
        return;
      }
      setSlot(null);
      setNotice(result.notice);
    },
    [slot, confirmAssignment],
  );

  const changeRange = useCallback(
    (next: BoardRange) => {
      const size = RANGE_SIZE[next];
      // Start from today when viewing the current week, otherwise from Sunday.
      const todayIndex = weekId === getWeekId() ? new Date().getDay() : 0;
      setRange(next);
      setStartDay(Math.min(todayIndex, 7 - size));
    },
    [weekId],
  );

  /** Moves the visible window; rolls into the neighbouring week at the edges. */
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

  if (!isHydrated || !state || !weekId) return <ScheduleSkeleton />;

  const size = RANGE_SIZE[range];
  const firstDay = Math.min(startDay, 7 - size);
  const visibleDays = Array.from({ length: size }, (_, i) => firstDay + i);
  const isCurrentWeek = weekId === getWeekId();
  const weekAssignments = state.scheduling.assignments;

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
                  {SCHEDULE_TITLE}
                </h1>
                <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                  דמו
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <AppNav />
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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

            <ul
              className="flex flex-wrap items-center gap-x-3 gap-y-1"
              aria-label="מקרא סטטוסים"
            >
              {LEGEND_LEVELS.map((level) => (
                <li
                  key={level}
                  className="flex items-center gap-1.5 text-[11px] text-slate-600"
                >
                  <span
                    aria-hidden
                    className={[
                      "h-2.5 w-2.5 rounded-full",
                      LEVEL_STYLES[level].dot,
                    ].join(" ")}
                  />
                  {FIT_LEVEL_LABELS[level]}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        {weekClosed && (
          <div
            role="status"
            className="rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-700"
          >
            שבוע זה הסתיים — הסידור מוצג לצפייה בלבד.
          </div>
        )}

        <WeekBoard
          weekId={weekId}
          assignments={weekAssignments}
          getAssignmentFit={getAssignmentFit}
          onSlotClick={handleSlotClick}
          readOnly={weekClosed}
          visibleDays={visibleDays}
        />

        <div className="flex justify-center pb-2">
          <button
            type="button"
            onClick={() => {
              resetSchedule();
              setToast("סידור ההדגמה אופס (נתוני הטופס נשמרו)");
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            איפוס סידור ההדגמה
          </button>
        </div>

        <footer className="pb-8 text-center text-xs text-slate-400">
          דמו לתצוגה בלבד · אין שליחת הודעות אמיתית · G1 SmartShift
        </footer>
      </main>

      {slot && (
        <AssignmentDialog
          key={`${slot.date}|${slot.shift}`}
          state={state}
          slot={slot}
          onClose={() => setSlot(null)}
          onConfirm={handleConfirm}
        />
      )}

      <ChangeNoticeToast notice={notice} onDismiss={() => setNotice(null)} />
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
