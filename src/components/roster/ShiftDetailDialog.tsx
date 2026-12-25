"use client";

import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import { DAYS } from "@/lib/constants";
import { SHIFT_TYPE_LABELS } from "@/lib/roster/constants";
import { candidatesForShift, type CandidateTone } from "@/lib/roster/candidates";
import { assignedCount } from "@/lib/roster/derived";
import {
  previewDayStructure,
  STRUCTURE_ACTION_LABELS,
  type DayStructure,
} from "@/lib/roster/structure";
import {
  crossesMidnight,
  formatDurationHours,
  instanceDurationHours,
  weekdayOfDate,
} from "@/lib/roster/time";
import type {
  RosterState,
  ShiftAssignment,
  ShiftInstance,
  ShiftType,
} from "@/lib/roster/types";
import { ClockRange } from "./ClockRange";

type ShiftDetailDialogProps = {
  state: RosterState;
  instance: ShiftInstance;
  onClose: () => void;
  onAssign: (workerId: string) => string | null | Promise<string | null>;
  onRemove: (assignmentId: string) => string | null | Promise<string | null>;
  onMove: (assignmentId: string) => void;
  onSwap: (assignmentId: string) => void;
  onReplace: (assignmentId: string, workerId: string) => string | null | Promise<string | null>;
  onSaveHours: (patch: {
    shiftType: ShiftType;
    startTime: string;
    endTime: string;
  }) => string | null | Promise<string | null>;
  onSaveHeadcount: (requiredHeadcount: number) => string | null | Promise<string | null>;
  onDelete: () => string | null | Promise<string | null>;
  onApplyStructure: (structure: DayStructure) => string | null | Promise<string | null>;
};

type ConfirmKind =
  | { kind: "delete" }
  | { kind: "hours" }
  | { kind: "structure"; structure: DayStructure };

export function ShiftDetailDialog({
  state,
  instance,
  onClose,
  onAssign,
  onRemove,
  onMove,
  onSwap,
  onReplace,
  onSaveHours,
  onSaveHeadcount,
  onDelete,
  onApplyStructure,
}: ShiftDetailDialogProps) {
  const titleId = useId();
  const unitName =
    state.units.find((unit) => unit.id === instance.unitId)?.nameHe ?? instance.unitId;
  const weekday = DAYS[weekdayOfDate(instance.startDate)]?.label ?? instance.startDate;
  const assignments = state.assignments.filter(
    (assignment) => assignment.shiftInstanceId === instance.id,
  );
  const assignedNames = assignments.map(
    (assignment) =>
      state.workers.find((worker) => worker.id === assignment.workerId)?.displayName ??
      assignment.workerId,
  );
  const duration = formatDurationHours(instanceDurationHours(instance));
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [startTime, setStartTime] = useState(instance.startTime);
  const [endTime, setEndTime] = useState(instance.endTime);
  const [headcount, setHeadcount] = useState(String(instance.requiredHeadcount));
  const [replaceId, setReplaceId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null);
  const candidates = candidatesForShift(state, instance, query);
  const unitWorkers = candidates.filter((item) => item.inShiftUnit);
  const otherWorkers = candidates.filter((item) => !item.inShiftUnit);
  const draftHours = instanceDurationHours({
    startDate: instance.startDate,
    startTime,
    endTime,
  });
  const structurePreview =
    confirm?.kind === "structure"
      ? previewDayStructure(
          state,
          instance.unitId,
          instance.startDate,
          confirm.structure,
        )
      : null;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (confirm) {
          setConfirm(null);
          return;
        }
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [confirm, onClose]);

  const run = async (result: string | null | Promise<string | null>) => {
    const message = await result;
    if (message) {
      setError(message);
      return false;
    }
    setError(null);
    return true;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="סגור פרטי משמרת"
        className="absolute inset-0 bg-slate-900/40"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[min(88vh,calc(100dvh-8.5rem))] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div>
            <h2 id={titleId} className="text-base font-bold text-slate-900">
              {unitName} · {SHIFT_TYPE_LABELS[instance.shiftType]}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              יום {weekday} · {instance.startDate}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              <ClockRange startTime={instance.startTime} endTime={instance.endTime} />
              {crossesMidnight(instance.startTime, instance.endTime) ? " · חוצה חצות" : ""}
              {" · "}
              {duration} שע׳
              {" · "}
              {assignedCount(state.assignments, instance.id)}/{instance.requiredHeadcount}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור חלון"
            className="rounded-lg p-1 text-slate-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {(error || confirm) && (
          <div className="space-y-3 border-b border-slate-100 px-4 py-3">
          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          )}

          {confirm?.kind === "delete" && (
            <section className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-3">
              <h3 className="text-sm font-bold text-rose-950">אישור מחיקת משמרת</h3>
              <p className="text-sm text-rose-950">
                יחידה: {unitName}
                <br />
                יום: {weekday} · {instance.startDate}
                <br />
                סוג משמרת: {SHIFT_TYPE_LABELS[instance.shiftType]}
                <br />
                שעות:{" "}
                <ClockRange startTime={instance.startTime} endTime={instance.endTime} />
                {" · "}
                {duration} שע׳
              </p>
              {assignedNames.length > 0 ? (
                <p className="text-sm font-semibold text-rose-900">
                  לא ניתן למחוק משמרת עם עובדים משובצים: {assignedNames.join(", ")}. יש
                  להעביר או להסיר את השיבוצים לפני המחיקה.
                </p>
              ) : (
                <p className="text-sm text-rose-900">המשמרת ריקה. המחיקה תסיר אותה מהלוח.</p>
              )}
              <div className="flex flex-wrap gap-2">
                {assignedNames.length === 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (await run(onDelete())) {
                        setConfirm(null);
                        onClose();
                      }
                    }}
                    className="rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white"
                  >
                    אישור מחיקת המשמרת
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirm(null)}
                  className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-semibold"
                >
                  ביטול
                </button>
              </div>
            </section>
          )}

          {confirm?.kind === "hours" && (
            <section className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3">
              <h3 className="text-sm font-bold text-amber-950">אישור שינוי שעות</h3>
              <p className="text-sm text-amber-950">
                {unitName} · יום {weekday} · {SHIFT_TYPE_LABELS[instance.shiftType]}
                <br />
                מ־
                <ClockRange startTime={instance.startTime} endTime={instance.endTime} />
                {" אל "}
                <ClockRange startTime={startTime} endTime={endTime} />
                {" · "}
                {formatDurationHours(draftHours)} שע׳
              </p>
              <p className="text-sm text-amber-950">
                שיבוצים:{" "}
                {assignedNames.length > 0 ? assignedNames.join(", ") : "אין שיבוצים"}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (
                      await run(
                        onSaveHours({
                          shiftType: instance.shiftType,
                          startTime,
                          endTime,
                        }),
                      )
                    ) {
                      setConfirm(null);
                    }
                  }}
                  className="rounded-lg bg-amber-800 px-3 py-2 text-sm font-semibold text-white"
                >
                  אישור שמירת השעות
                </button>
                <button
                  type="button"
                  onClick={() => setConfirm(null)}
                  className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm font-semibold"
                >
                  ביטול
                </button>
              </div>
            </section>
          )}

          {confirm?.kind === "structure" && structurePreview && (
            <section className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3">
              <h3 className="text-sm font-bold text-amber-950">אישור שינוי מבנה משמרות</h3>
              <p className="text-sm text-amber-950">
                {structurePreview.unitName} · יום {weekday} · {instance.startDate}
                <br />
                {confirm.structure === "two-twelve"
                  ? "שתי משמרות של 12 שעות"
                  : "משמרות התבנית של היחידה ליום זה"}
              </p>
              <ul className="space-y-1 text-sm text-amber-950">
                {structurePreview.shifts.map((shift) => (
                  <li key={`${shift.instanceId ?? shift.shiftType}-${shift.action}-${shift.startTime}`}>
                    {shift.label} · {STRUCTURE_ACTION_LABELS[shift.action]} ·{" "}
                    <ClockRange startTime={shift.startTime} endTime={shift.endTime} />
                    {" · "}
                    {formatDurationHours(shift.hours)} שע׳
                    {" · "}
                    {shift.assignedNames.length > 0
                      ? shift.assignedNames.join(", ")
                      : "אין שיבוצים"}
                  </li>
                ))}
              </ul>
              {structurePreview.blockedNames.length > 0 ? (
                <p className="text-sm font-semibold text-rose-900">
                  לא ניתן לשנות את המבנה לפני העברה או הסרה של:{" "}
                  {structurePreview.blockedNames.join(", ")}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {structurePreview.blockedNames.length === 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (await run(onApplyStructure(confirm.structure))) {
                        setConfirm(null);
                      }
                    }}
                    className="rounded-lg bg-amber-800 px-3 py-2 text-sm font-semibold text-white"
                  >
                    אישור שינוי המבנה
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirm(null)}
                  className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm font-semibold"
                >
                  ביטול
                </button>
              </div>
            </section>
          )}
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3 pb-4">
          <section>
            <h3 className="text-xs font-bold text-slate-700">משובצים</h3>
            {assignments.length === 0 ? (
              <p className="mt-1 text-sm font-semibold text-orange-800">חסר שיבוץ</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {assignments.map((assignment: ShiftAssignment) => {
                  const name =
                    state.workers.find((worker) => worker.id === assignment.workerId)
                      ?.displayName ?? assignment.workerId;
                  return (
                    <li
                      key={assignment.id}
                      className="rounded-lg border border-slate-200 px-2 py-2"
                    >
                      <p className="text-sm font-semibold text-slate-900">{name}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => setReplaceId(assignment.id)}
                          className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold"
                        >
                          החלפה
                        </button>
                        <button
                          type="button"
                          onClick={() => onMove(assignment.id)}
                          className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold"
                        >
                          העברה
                        </button>
                        <button
                          type="button"
                          onClick={() => onSwap(assignment.id)}
                          className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold"
                        >
                          החלף עובד
                        </button>
                        <button
                          type="button"
                          onClick={() => void run(onRemove(assignment.id))}
                          className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold"
                        >
                          הסרה
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h3 className="text-xs font-bold text-slate-700">
              {replaceId ? "בחירת עובד להחלפה" : "הוספת עובד"}
            </h3>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="חיפוש עובד לפי שם"
              className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600">
              <li className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />פנוי</li>
              <li className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-orange-400" />מנוחה או חפיפה</li>
              <li className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-sky-300" />עובד ביום זה</li>
              <li className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />לא יכול לעבוד</li>
              <li className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm border border-slate-300 bg-white" />לא הגיש</li>
            </ul>
            <CandidateGroup
              title={unitWorkers.length > 0 ? "יחידת המשמרת" : null}
              rows={unitWorkers}
              onPick={(workerId) => {
                void (async () => {
                  if (replaceId) {
                    if (await run(onReplace(replaceId, workerId))) setReplaceId(null);
                    return;
                  }
                  await run(onAssign(workerId));
                })();
              }}
            />
            <CandidateGroup
              title={unitWorkers.length > 0 ? "שאר העובדים" : null}
              rows={otherWorkers}
              onPick={(workerId) => {
                void (async () => {
                  if (replaceId) {
                    if (await run(onReplace(replaceId, workerId))) setReplaceId(null);
                    return;
                  }
                  await run(onAssign(workerId));
                })();
              }}
            />
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-bold text-slate-700">שעות ותקן</h3>
            <label className="block text-xs text-slate-600">
              התחלה
              <input
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              />
            </label>
            <label className="block text-xs text-slate-600">
              סיום
              <input
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                if (startTime === instance.startTime && endTime === instance.endTime) {
                  setError("השעות לא השתנו");
                  return;
                }
                setError(null);
                setConfirm({ kind: "hours" });
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold"
            >
              שמירת שעות
            </button>
            <label className="block text-xs text-slate-600">
              תקן
              <input
                type="number"
                min={1}
                value={headcount}
                onChange={(event) => setHeadcount(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={() => void run(onSaveHeadcount(Number(headcount)))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold"
            >
              שמירת תקן
            </button>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-bold text-slate-700">מבנה משמרות ליום זה</h3>
            <p className="text-xs text-slate-500">
              השינוי חל על היחידה בתאריך זה בלבד. תבניות היחידה לא משתנות.
            </p>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setConfirm({ kind: "structure", structure: "two-twelve" });
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold"
            >
              שתי משמרות של 12 שעות
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setConfirm({ kind: "structure", structure: "three-eight" });
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold"
            >
              משמרות התבנית של 8 שעות
            </button>
          </section>

          <section className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setConfirm({ kind: "delete" });
              }}
              className="w-full rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800"
            >
              מחק משמרת
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

const TONE_CLASS: Record<CandidateTone, string> = {
  green: "border-emerald-300 bg-emerald-50",
  orange: "border-orange-300 bg-orange-50",
  blue: "border-sky-300 bg-sky-100",
  red: "border-rose-300 bg-rose-50",
  white: "border-slate-200 bg-white",
};

function CandidateGroup({
  title,
  rows,
  onPick,
}: {
  title: string | null;
  rows: ReturnType<typeof candidatesForShift>;
  onPick: (workerId: string) => void;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="mt-2">
      {title && <p className="text-[11px] font-semibold text-slate-500">{title}</p>}
      <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto">
        {rows.map((row) => (
          <li key={row.worker.id}>
            <button
              type="button"
              onClick={() => onPick(row.worker.id)}
              className={`w-full rounded-lg border px-2 py-1.5 text-right text-sm ${TONE_CLASS[row.tone]}`}
            >
              <span className="font-medium text-slate-900">{row.worker.displayName}</span>
              <span className="mt-0.5 block text-[11px] text-slate-600">
                {row.label}
                {row.unitMark ? ` · ${row.unitMark}` : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
