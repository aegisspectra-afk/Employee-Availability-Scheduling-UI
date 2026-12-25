"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { format } from "date-fns";
import { useRoster } from "@/hooks/useRoster";
import { WeekSelector } from "@/components/availability/WeekSelector";
import { Toast } from "@/components/availability/Toast";
import { RangeToggle, RANGE_SIZE, type BoardRange } from "@/components/schedule/RangeToggle";
import { formatWeekRange, getWeekDates, getWeekId } from "@/lib/week-utils";
import {
  PATROL_BODY_ID,
  PATROL_BODY_NAME,
} from "@/lib/roster/constants";
import type { ShiftInstance, SpecialDutyKind, SpecialShift } from "@/lib/roster/types";
import { weekStaffing } from "@/lib/roster/derived";
import { AssignmentDialog } from "./AssignmentDialog";
import { AssignmentLogDialog } from "./AssignmentLogDialog";
import { BlockedAssignmentDialog } from "./BlockedAssignmentDialog";
import { WorkerAvailabilityDialog } from "./WorkerAvailabilityDialog";
import { ResetScheduleDialog } from "./ResetScheduleDialog";
import { RosterBoard } from "./RosterBoard";
import { ScheduleActionBar } from "./ScheduleActionBar";
import { ShiftDialog, type ShiftDialogValue } from "./ShiftDialog";
import { ShiftDetailDialog } from "./ShiftDetailDialog";
import { SpecialDutyBoard } from "./SpecialDutyBoard";
import { SpecialShiftDialog, type SpecialShiftDialogValue } from "./SpecialShiftDialog";
import { UnitWorkerRail, type WorkerFilter } from "./UnitWorkerRail";
import { WeekMetrics } from "./WeekMetrics";

type CreateTarget = { unitId: string; startDate: string };
type AssignTarget =
  | { action: "add"; instanceId: string }
  | { action: "move"; assignmentId: string }
  | { action: "special" };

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
      <div className="mx-auto max-w-[100rem] animate-pulse space-y-4 px-4 py-6">
        <div className="h-12 rounded-xl bg-slate-200/70" />
        <div className="h-96 rounded-2xl bg-slate-200/70" />
      </div>
    </div>
  );
}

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
    addSameTypeShift,
    editShift,
    cancelShift,
    applyStructure,
    createSpecial,
    editSpecial,
    cancelSpecial,
    resetWeek,
    submitAvailability,
    tryAssign,
    tryMove,
    tryRelocate,
    tryRemove,
    tryReplace,
    changeHeadcount,
    publishWeek,
  } = useRoster();

  const width = useSyncExternalStore(
    subscribeViewport,
    viewportWidth,
    serverViewportWidth,
  );
  const phone = width < 640;
  const drawerRail = width < 1024;
  const defaultRange: BoardRange = phone ? "day" : "week";
  const [rangeOverride, setRangeOverride] = useState<BoardRange | null>(null);
  const range = phone ? "day" : (rangeOverride ?? defaultRange);
  const [startDay, setStartDay] = useState(0);
  const [query, setQuery] = useState("");
  const [workerFilter, setWorkerFilter] = useState<WorkerFilter>("all");
  const [shortageOnly, setShortageOnly] = useState(false);
  const [collapsedUnits, setCollapsedUnits] = useState<Set<string>>(new Set());
  const [openShiftId, setOpenShiftId] = useState<string | null>(null);
  const [swapAssignmentId, setSwapAssignmentId] = useState<string | null>(null);
  const [swapPick, setSwapPick] = useState<ShiftInstance | null>(null);
  const [swapConfirm, setSwapConfirm] = useState<{
    targetInstanceId: string;
    targetAssignmentId: string | null;
  } | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<"success" | "error">("success");
  const [createTarget, setCreateTarget] = useState<CreateTarget | null>(null);
  const [editTarget, setEditTarget] = useState<ShiftInstance | null>(null);
  const [assignTarget, setAssignTarget] = useState<AssignTarget | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [workersOpen, setWorkersOpen] = useState(false);
  const [specialCreate, setSpecialCreate] = useState<SpecialDutyKind | null>(null);
  const [specialEdit, setSpecialEdit] = useState<SpecialShift | null>(null);
  const [openWorkerId, setOpenWorkerId] = useState<string | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  const showToast = useCallback((message: string, tone: "success" | "error" = "success") => {
    setToastTone(tone);
    setToast(message);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    if (!swapAssignmentId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setSwapAssignmentId(null);
        setSwapPick(null);
        setSwapConfirm(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [swapAssignmentId]);

  useEffect(() => {
    if (!workersOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [workersOpen]);

  useEffect(() => {
    const page = pageRef.current;
    const header = headerRef.current;
    if (!page || !header) return;
    const updateOffset = () => {
      page.style.setProperty(
        "--schedule-sticky-offset",
        `${Math.round(header.getBoundingClientRect().height)}px`,
      );
    };
    updateOffset();
    const observer = new ResizeObserver(updateOffset);
    observer.observe(header);
    return () => observer.disconnect();
  }, [isHydrated, weekId]);

  const changeRange = useCallback(
    (next: BoardRange) => {
      if (phone) return;
      const size = RANGE_SIZE[next];
      const todayIndex = weekId === getWeekId() ? new Date().getDay() : 0;
      setRangeOverride(next);
      setStartDay(Math.min(todayIndex, 7 - size));
    },
    [phone, weekId],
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

  const size = RANGE_SIZE[range];
  const firstDay = Math.min(startDay, 7 - size);
  const visibleDays = useMemo(
    () => Array.from({ length: size }, (_, i) => firstDay + i),
    [firstDay, size],
  );
  const visibleDates = useMemo(() => {
    if (!weekId) return [];
    const dates = getWeekDates(weekId);
    return visibleDays.map((dayIndex) => format(dates[dayIndex], "yyyy-MM-dd"));
  }, [visibleDays, weekId]);

  const visibleShortageCount = useMemo(() => {
    if (!derived) return 0;
    const dates = new Set(visibleDates);
    return derived.shortages.filter((item) => dates.has(item.startDate)).length;
  }, [derived, visibleDates]);

  if (!isHydrated || !state || !weekId || !derived) return <RosterSkeleton />;

  const isCurrentWeek = weekId === getWeekId();
  const defaultSpecialDate = visibleDates[0] ?? weekId;
  const openWorker = openWorkerId
    ? state.workers.find((worker) => worker.id === openWorkerId)
    : undefined;
  const openShift = openShiftId
    ? state.instances.find((item) => item.id === openShiftId && !item.cancelled)
    : undefined;
  const published = (state.publishedWeekIds ?? []).includes(weekId);
  const staffing = weekStaffing(state, weekId);
  const today = format(new Date(), "yyyy-MM-dd");
  const moveAssignmentRecord =
    assignTarget?.action === "move"
      ? state.assignments.find((item) => item.id === assignTarget.assignmentId)
      : undefined;
  const moveInstance = moveAssignmentRecord
    ? state.instances.find((item) => item.id === moveAssignmentRecord.shiftInstanceId)
    : undefined;
  const swapAssignment = swapAssignmentId
    ? state.assignments.find((item) => item.id === swapAssignmentId)
    : undefined;
  const swapSourceInstance = swapAssignment
    ? state.instances.find((item) => item.id === swapAssignment.shiftInstanceId)
    : undefined;
  const cancelSwap = () => {
    setSwapAssignmentId(null);
    setSwapPick(null);
    setSwapConfirm(null);
  };

  const chooseSwapTarget = (instance: ShiftInstance) => {
    if (!swapAssignment || !swapSourceInstance) return;
    if (instance.id === swapSourceInstance.id) return;
    const occupants = state.assignments.filter(
      (assignment) => assignment.shiftInstanceId === instance.id,
    );
    if (occupants.length < instance.requiredHeadcount) {
      setSwapConfirm({ targetInstanceId: instance.id, targetAssignmentId: null });
      return;
    }
    if (occupants.length === 1) {
      setSwapConfirm({
        targetInstanceId: instance.id,
        targetAssignmentId: occupants[0].id,
      });
      return;
    }
    setSwapPick(instance);
  };

  const showShortages = () => {
    const first = derived.shortages.find((item) => visibleDates.includes(item.startDate));
    if (!first) {
      showToast("אין משמרות חסרות בלוח המוצג");
      return;
    }
    document.getElementById(`shift-${first.instanceId}`)?.scrollIntoView({
      block: "center",
      inline: "center",
    });
  };

  return (
    <div
      ref={pageRef}
      className="min-h-dvh w-full max-w-full bg-[image:var(--page-gradient)] text-slate-900"
    >
      <header
        ref={headerRef}
        className="sticky top-0 z-30 w-full border-b border-slate-200/80 bg-white/95"
      >
        <div className="w-full space-y-2 px-2 py-2.5 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-[11px] font-bold text-white"
                aria-label="סמל המערכת"
              >
                כ״א
              </div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">סידור עבודה</h1>
              <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                {published ? "פורסם מקומית" : "לא פורסם"}
              </span>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <span className="sr-only">יחידה</span>
                <select
                  aria-label="בורר יחידה"
                  value={PATROL_BODY_ID}
                  onChange={() => undefined}
                  className="max-w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800"
                >
                  <option value={PATROL_BODY_ID}>{PATROL_BODY_NAME}</option>
                </select>
              </label>
            </div>
          </div>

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
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                לשבוע הנוכחי
              </button>
            )}
            {!phone && (
              <RangeToggle
                range={range}
                onRangeChange={changeRange}
                onPrevWindow={() => moveWindow(-1)}
                onNextWindow={() => moveWindow(1)}
              />
            )}
            {phone && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => moveWindow(-1)}
                  aria-label="יום קודם"
                  className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700"
                >
                  יום קודם
                </button>
                <button
                  type="button"
                  onClick={() => moveWindow(1)}
                  aria-label="יום הבא"
                  className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700"
                >
                  יום הבא
                </button>
              </div>
            )}
            {drawerRail && (
              <button
                type="button"
                onClick={() => setWorkersOpen(true)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                עובדי היחידה
              </button>
            )}
          </div>

          <ScheduleActionBar
            shortageCount={visibleShortageCount}
            shortageOnly={shortageOnly}
            published={published}
            onShowShortages={showShortages}
            onToggleShortageOnly={() => setShortageOnly((value) => !value)}
            onOpenLog={() => setLogOpen(true)}
            onPublish={() => {
              void publishWeek(!published).then((error) => {
                if (error) {
                  showToast(error, "error");
                  return;
                }
                showToast("הסידור פורסם");
              });
            }}
            onReset={() => setResetOpen(true)}
          />
          {derived.missingTemplateShifts.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs text-slate-600">
                חסרות {derived.missingTemplateShifts.length} משמרות מתבנית פעילה.
                החלה על שבוע שכבר נבנה דורשת פעולה מפורשת.
              </p>
              <button
                type="button"
                onClick={() => {
                  void applyTemplates().then(() => showToast("התבניות הוחלו על השבוע"));
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                החלת תבניות על השבוע
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="flex w-full min-w-0 items-start gap-2 p-2 sm:gap-3 sm:p-3">
        {!drawerRail && (
          <div
            className="sticky w-52 shrink-0 self-start lg:w-60"
            style={{
              top: "calc(var(--schedule-sticky-offset) + 0.5rem)",
              height: "calc(100dvh - var(--schedule-sticky-offset) - 1rem)",
            }}
          >
            <UnitWorkerRail
              bodyName={PATROL_BODY_NAME}
              state={state}
              weekId={weekId}
              query={query}
              filter={workerFilter}
              onQueryChange={setQuery}
              onFilterChange={setWorkerFilter}
              onOpenWorker={setOpenWorkerId}
              scrollable
            />
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <WeekMetrics staffing={staffing} />
          {swapAssignment && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900">
              <p>נבחר עובד להחלפה – כעת בחר משמרת יעד</p>
              <button
                type="button"
                onClick={cancelSwap}
                className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-semibold"
              >
                ביטול
              </button>
            </div>
          )}
          <RosterBoard
            weekId={weekId}
            state={state}
            derived={derived}
            visibleDays={visibleDays}
            layout={phone ? "stack" : "grid"}
            shortageOnly={shortageOnly}
            collapsedUnits={collapsedUnits}
            today={today}
            swapSourceInstanceId={swapSourceInstance?.id ?? null}
            onToggleUnit={(unitId) => {
              setCollapsedUnits((current) => {
                const next = new Set(current);
                if (next.has(unitId)) next.delete(unitId);
                else next.add(unitId);
                return next;
              });
            }}
            onOpenShift={(instance) => {
              if (swapAssignmentId) {
                chooseSwapTarget(instance);
                return;
              }
              setOpenShiftId(instance.id);
            }}
            onDropWorker={(instanceId, workerId) => {
              void tryAssign(instanceId, workerId).then((error) => {
                if (error) {
                  showToast(error, "error");
                  return;
                }
                showToast("העובד שובץ במשמרת");
              });
            }}
            onCreate={(unitId, startDate) => setCreateTarget({ unitId, startDate })}
            onAddSameType={(unitId, startDate, shiftType) => {
              void addSameTypeShift(unitId, startDate, shiftType).then((error) => {
                if (error) {
                  showToast(error, "error");
                  return;
                }
                showToast("נוספה משמרת נוספת לתאריך זה");
              });
            }}
          />
          <SpecialDutyBoard
            shifts={state.specialShifts ?? []}
            visibleDates={visibleDates}
            onDefine={setSpecialCreate}
            onEdit={setSpecialEdit}
            onAddWorker={() => setAssignTarget({ action: "special" })}
          />
        </div>
      </div>

      {drawerRail && workersOpen && (
        <div className="fixed inset-0 z-40 flex justify-start bg-slate-900/30">
          <button
            type="button"
            aria-label="סגור רשימת עובדים"
            className="absolute inset-0"
            onClick={() => setWorkersOpen(false)}
          />
          <div className="relative z-10 flex h-full min-h-0 w-[min(100%,22rem)] flex-col p-3">
            <UnitWorkerRail
              bodyName={PATROL_BODY_NAME}
              state={state}
              weekId={weekId}
              query={query}
              filter={workerFilter}
              onQueryChange={setQuery}
              onFilterChange={setWorkerFilter}
              onOpenWorker={(workerId) => {
                setOpenWorkerId(workerId);
                setWorkersOpen(false);
              }}
              scrollable
            />
          </div>
        </div>
      )}

      {createTarget && (
        <ShiftDialog
          mode="create"
          unitName={unitName(createTarget.unitId)}
          startDate={createTarget.startDate}
          unitId={createTarget.unitId}
          templates={state.templates}
          onClose={() => setCreateTarget(null)}
          onSave={(value: ShiftDialogValue) => {
            void createShift({ ...createTarget, ...value }).then((error) => {
              if (error) {
                showToast(error);
                return;
              }
              setCreateTarget(null);
              showToast("המשמרת נוספה לתאריך זה");
            });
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
            void editShift(editTarget.id, value).then((error) => {
              if (error) {
                showToast(error);
                return;
              }
              setEditTarget(null);
              showToast("שעות המשמרת עודכנו לתאריך זה בלבד");
            });
          }}
          onCancelShift={() => {
            void cancelShift(editTarget.id).then((error) => {
              if (error) {
                showToast(error);
                return;
              }
              setEditTarget(null);
              showToast("המשמרת בוטלה בתאריך זה");
            });
          }}
        />
      )}

      {(specialCreate || specialEdit) && (
        <SpecialShiftDialog
          mode={specialEdit ? "edit" : "create"}
          defaultDate={defaultSpecialDate}
          defaultKind={specialCreate ?? specialEdit?.kind}
          shift={specialEdit}
          onClose={() => {
            setSpecialCreate(null);
            setSpecialEdit(null);
          }}
          onSave={(value: SpecialShiftDialogValue) => {
            const error = specialEdit
              ? editSpecial(specialEdit.id, {
                  startTime: value.startTime,
                  endTime: value.endTime,
                })
              : createSpecial(value);
            if (error) {
              showToast(error);
              return;
            }
            setSpecialCreate(null);
            setSpecialEdit(null);
            showToast(specialEdit ? "שעות המשמרת עודכנו" : "המשמרת הוגדרה");
          }}
          onCancelShift={
            specialEdit
              ? () => {
                  const error = cancelSpecial(specialEdit.id);
                  if (error) {
                    showToast(error);
                    return;
                  }
                  setSpecialEdit(null);
                  showToast("המשמרת בוטלה");
                }
              : undefined
          }
        />
      )}

      {assignTarget?.action === "special" && (
        <BlockedAssignmentDialog
          actionLabel="הוספת עובד"
          onClose={() => setAssignTarget(null)}
        />
      )}

      {openShift && (
        <ShiftDetailDialog
          key={`${openShift.id}-${openShift.updatedAt}-${openShift.requiredHeadcount}`}
          state={state}
          instance={openShift}
          onClose={() => setOpenShiftId(null)}
          onAssign={async (workerId) => {
            const error = await tryAssign(openShift.id, workerId);
            if (error) return error;
            showToast("העובד שובץ במשמרת");
            return null;
          }}
          onRemove={async (assignmentId) => {
            const error = await tryRemove(assignmentId);
            if (error) return error;
            showToast("העובד הוסר מהמשמרת");
            return null;
          }}
          onMove={(assignmentId) => setAssignTarget({ action: "move", assignmentId })}
          onSwap={(assignmentId) => {
            setOpenShiftId(null);
            setSwapPick(null);
            setSwapConfirm(null);
            setSwapAssignmentId(assignmentId);
          }}
          onReplace={async (assignmentId, workerId) => {
            const error = await tryReplace(assignmentId, workerId);
            if (error) return error;
            showToast("העובד הוחלף במשמרת");
            return null;
          }}
          onSaveHours={async (patch) => {
            const error = await editShift(openShift.id, patch);
            if (error) return error;
            showToast("שעות המשמרת עודכנו לתאריך זה בלבד");
            return null;
          }}
          onSaveHeadcount={async (requiredHeadcount) => {
            const error = await changeHeadcount(openShift.id, requiredHeadcount);
            if (error) return error;
            showToast("התקן עודכן");
            return null;
          }}
          onDelete={async () => {
            const error = await cancelShift(openShift.id);
            if (error) return error;
            showToast("המשמרת נמחקה");
            return null;
          }}
          onApplyStructure={async (structure) => {
            const error = await applyStructure(
              openShift.unitId,
              openShift.startDate,
              structure,
            );
            if (error) return error;
            showToast("מבנה המשמרות עודכן לתאריך זה בלבד");
            return null;
          }}
        />
      )}

      {moveAssignmentRecord && moveInstance && (
        <AssignmentDialog
          mode="move"
          state={state}
          instance={moveInstance}
          assignment={moveAssignmentRecord}
          onClose={() => setAssignTarget(null)}
          onAssign={() => "המשמרת לא נמצאה"}
          onMove={async (targetInstanceId) => {
            const error = await tryMove(moveAssignmentRecord.id, targetInstanceId);
            if (error) return error;
            showToast("העובד הועבר למשמרת");
            return null;
          }}
        />
      )}

      {openWorker && weekId && (
        <WorkerAvailabilityDialog
          worker={openWorker}
          weekId={weekId}
          state={state}
          onClose={() => setOpenWorkerId(null)}
          onSubmit={(available) => {
            const error = submitAvailability(openWorker.id, available);
            if (error) return error;
            showToast("הזמינות הוגשה");
            return null;
          }}
        />
      )}

      {logOpen && (
        <AssignmentLogDialog
          weekId={weekId}
          entries={state.assignmentLog ?? []}
          onClose={() => setLogOpen(false)}
        />
      )}

      {resetOpen && (
        <ResetScheduleDialog
          weekLabel={formatWeekRange(weekId)}
          onClose={() => setResetOpen(false)}
          onConfirm={() => {
            void resetWeek().then((error) => {
              if (error) {
                showToast(error, "error");
                return;
              }
              setResetOpen(false);
              showToast("הסידור אופס לשבוע הנבחר");
            });
          }}
        />
      )}

      {swapPick && swapAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="סגור בחירת עובד"
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setSwapPick(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl"
          >
            <h2 className="text-sm font-bold text-slate-900">בחירת עובד להחלפה</h2>
            <ul className="mt-3 space-y-2">
              {state.assignments
                .filter((assignment) => assignment.shiftInstanceId === swapPick.id)
                .map((assignment) => {
                  const name =
                    state.workers.find((worker) => worker.id === assignment.workerId)
                      ?.displayName ?? assignment.workerId;
                  return (
                    <li key={assignment.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSwapConfirm({
                            targetInstanceId: swapPick.id,
                            targetAssignmentId: assignment.id,
                          });
                          setSwapPick(null);
                        }}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-right text-sm"
                      >
                        {name}
                      </button>
                    </li>
                  );
                })}
            </ul>
            <button
              type="button"
              onClick={() => setSwapPick(null)}
              className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
            >
              ביטול
            </button>
          </div>
        </div>
      )}

      {swapConfirm && swapAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="סגור אישור"
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setSwapConfirm(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {swapConfirm.targetAssignmentId ? "אישור החלפה הדדית" : "אישור העברה"}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {swapConfirm.targetAssignmentId
                ? "שני העובדים יוחלפו בין המשמרות."
                : "העובד יועבר למשמרת היעד."}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSwapConfirm(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={() => {
                  void tryRelocate(
                    swapAssignment.id,
                    swapConfirm.targetInstanceId,
                    swapConfirm.targetAssignmentId,
                  ).then((error) => {
                    if (error) {
                      showToast(error, "error");
                      return;
                    }
                    cancelSwap();
                    showToast(
                      swapConfirm.targetAssignmentId
                        ? "העובדים הוחלפו"
                        : "העובד הועבר למשמרת",
                    );
                  });
                }}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white"
              >
                אישור
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast message={toast} tone={toastTone} onDismiss={() => setToast(null)} />
    </div>
  );
}
