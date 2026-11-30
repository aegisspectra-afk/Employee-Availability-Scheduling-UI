"use client";

import { useEffect, useId, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  ChevronDown,
  Info,
  Minus,
  Send,
  ShieldCheck,
  UserMinus,
  X,
} from "lucide-react";
import type { PersistedState } from "@/lib/types";
import { CERTIFICATION_LABELS, SHIFT_REQUIRED_CERTS } from "@/lib/scheduling/constants";
import {
  evaluateCandidates,
  previewReplacement,
  type Candidate,
} from "@/lib/scheduling/service";
import { describeSlotWithTime, formatHours } from "@/lib/scheduling/time";
import type { RosterEmployee, ShiftSlot } from "@/lib/scheduling/types";
import { isEmployeeAvailable } from "@/lib/scheduling/availability-source";
import { AvailabilityPanel } from "./AvailabilityPanel";
import { EmployeeAvatar } from "./EmployeeAvatar";
import { FitBadge } from "./FitBadge";
import { ReasonList } from "./ReasonList";
import { LEVEL_STYLES } from "./status";

/** Pseudo-id for "leave the shift empty". */
const EMPTY_ID = "__empty__";

type AssignmentDialogProps = {
  state: PersistedState;
  slot: ShiftSlot;
  onClose: () => void;
  /** Called ONLY after the explicit final approval. */
  onConfirm: (employeeId: string | null, approved: boolean) => void;
};

function HoursChip({ before, after, target }: { before: number; after: number; target: number }) {
  const over = after > target;
  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] tabular-nums",
        over ? "bg-orange-50 text-orange-700" : "bg-slate-100 text-slate-600",
      ].join(" ")}
      title="שעות שבועיות לאחר השיבוץ / יעד"
    >
      {formatHours(after)}/{formatHours(target)} ש׳
      {before !== after && <span className="text-slate-400">(מ־{formatHours(before)})</span>}
    </span>
  );
}

function SubmittedChip({ submitted }: { submitted: boolean }) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium",
        submitted
          ? "bg-emerald-50 text-emerald-700"
          : "bg-slate-100 text-slate-500",
      ].join(" ")}
    >
      {submitted ? (
        <Check className="h-3 w-3" aria-hidden />
      ) : (
        <Minus className="h-3 w-3" aria-hidden />
      )}
      {submitted ? "הגיש זמינות למשמרת" : "לא הגיש זמינות למשמרת"}
    </span>
  );
}

function EmployeeLine({ employee }: { employee: RosterEmployee }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <EmployeeAvatar id={employee.id} name={employee.name} />
      <span className="min-w-0 text-right">
        <span className="block truncate text-sm font-semibold text-slate-900">
          {employee.name}
        </span>
        <span className="block truncate text-[11px] text-slate-500">
          {employee.role}
        </span>
      </span>
    </span>
  );
}

export function AssignmentDialog({
  state,
  slot,
  onClose,
  onConfirm,
}: AssignmentDialogProps) {
  const titleId = useId();
  const [step, setStep] = useState<"select" | "preview">("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [approved, setApproved] = useState(false);

  const candidates = useMemo(() => evaluateCandidates(state, slot), [state, slot]);
  const current = candidates.find((c) => c.isCurrent)?.employee ?? null;
  const required = SHIFT_REQUIRED_CERTS[slot.shift]
    .map((c) => CERTIFICATION_LABELS[c])
    .join(" · ");

  const preview = useMemo(
    () =>
      selectedId
        ? previewReplacement(state, slot, selectedId === EMPTY_ID ? null : selectedId)
        : null,
    [state, slot, selectedId],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const needsApproval = Boolean(preview?.nextFit?.needsApproval);
  const canConfirm =
    Boolean(preview) &&
    (preview?.nextFit ? preview.nextFit.canAssign : true) &&
    (!needsApproval || approved);

  const title = current ? "החלפת סייר" : "שיבוץ סייר";

  const pick = (candidate: Candidate) => {
    setExpandedId(candidate.employee.id);
    if (candidate.isCurrent || !candidate.fit.canAssign) return;
    setSelectedId(candidate.employee.id);
    setApproved(false);
  };

  const toggleInfo = (id: string) =>
    setExpandedId((prev) => (prev === id ? null : id));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="presentation"
    >
      <button
        type="button"
        aria-label="סגור"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-bold text-slate-900 sm:text-lg">
              {title}
              {step === "preview" && (
                <span className="mr-2 text-sm font-medium text-slate-400">
                  · תצוגה מקדימה
                </span>
              )}
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {describeSlotWithTime(slot)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              הסמכה נדרשת: {required}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="סגור חלונית"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {step === "select" ? (
          <>
            <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3 sm:px-5">
              <p className="rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs text-blue-800">
                בחירת עובד ובדיקת התאמה אינן משנות את הסידור. השינוי יתבצע רק
                לאחר אישור סופי, ולא יישלחו הודעות לפני כן.
              </p>

              <ul className="space-y-2" aria-label="רשימת מועמדים">
                {candidates.map((candidate) => {
                  const { employee, fit, isCurrent } = candidate;
                  const selected = selectedId === employee.id;
                  const expanded = expandedId === employee.id;
                  const blocked = !fit.canAssign && !isCurrent;
                  return (
                    <li
                      key={employee.id}
                      className={[
                        "rounded-xl border transition",
                        selected
                          ? LEVEL_STYLES[fit.level].selected
                          : LEVEL_STYLES[fit.level].row,
                      ].join(" ")}
                    >
                      <div className="flex items-stretch">
                        <button
                          type="button"
                          onClick={() => pick(candidate)}
                          aria-pressed={selected}
                          aria-disabled={blocked || isCurrent}
                          aria-label={`${employee.name} — ${isCurrent ? "משובץ כעת" : fit.summary}`}
                          className={[
                            "flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl p-3 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40",
                            blocked || isCurrent ? "cursor-default" : "cursor-pointer",
                          ].join(" ")}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <EmployeeLine employee={employee} />
                            <FitBadge level={fit.level} />
                          </span>
                          <span className="flex flex-wrap items-center gap-1.5">
                            {isCurrent && (
                              <span className="rounded-md bg-blue-600 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                                משובץ כעת
                              </span>
                            )}
                            <SubmittedChip
                              submitted={isEmployeeAvailable(state, employee, slot)}
                            />
                            <HoursChip {...fit.hours} />
                            {employee.certifications.map((c) => (
                              <span
                                key={c}
                                className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500"
                              >
                                {CERTIFICATION_LABELS[c]}
                              </span>
                            ))}
                          </span>
                          {fit.level !== "green" && (
                            <span
                              className={[
                                "text-xs leading-relaxed",
                                fit.level === "red"
                                  ? "text-rose-700"
                                  : fit.level === "orange"
                                    ? "text-orange-700"
                                    : "text-slate-500",
                              ].join(" ")}
                            >
                              {fit.summary}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleInfo(employee.id)}
                          aria-expanded={expanded}
                          aria-label={`זמינות שהוגשה — ${employee.name}`}
                          className="flex w-10 shrink-0 items-start justify-center rounded-xl pt-3.5 text-slate-400 transition hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                        >
                          {expanded ? (
                            <ChevronDown className="h-4 w-4" aria-hidden />
                          ) : (
                            <Info className="h-4 w-4" aria-hidden />
                          )}
                        </button>
                      </div>

                      {expanded && (
                        <>
                          <AvailabilityPanel
                            state={state}
                            employee={employee}
                            slot={slot}
                          />
                          {blocked && (
                            <p className="mx-3 mb-2.5 rounded-md bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700">
                              קיימת מניעה קשיחה — לא ניתן לבחור בעובד זה.
                            </p>
                          )}
                        </>
                      )}
                    </li>
                  );
                })}

                {current && (
                  <li
                    className={[
                      "rounded-xl border border-dashed transition",
                      selectedId === EMPTY_ID
                        ? "border-slate-500 bg-slate-50 ring-2 ring-slate-400/30"
                        : "border-slate-300 bg-white hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(EMPTY_ID);
                        setApproved(false);
                      }}
                      aria-pressed={selectedId === EMPTY_ID}
                      className="flex w-full items-center gap-2 rounded-xl p-3 text-right text-sm font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                    >
                      <UserMinus className="h-4 w-4 text-slate-400" aria-hidden />
                      השארת המשמרת פנויה (הסרת השיבוץ של {current.name})
                    </button>
                  </li>
                )}
              </ul>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 sm:flex-row sm:justify-end sm:px-5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                ביטול
              </button>
              <button
                type="button"
                disabled={!selectedId}
                onClick={() => setStep("preview")}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                המשך לתצוגה מקדימה
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </>
        ) : (
          preview && (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
                <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="mb-1.5 text-[11px] font-semibold text-slate-500">
                      לפני
                    </p>
                    {preview.previous ? (
                      <>
                        <EmployeeLine employee={preview.previous} />
                        {preview.previousHours && (
                          <p className="mt-2 text-[11px] text-slate-500">
                            שעות שבועיות: {formatHours(preview.previousHours.before)} ←{" "}
                            {formatHours(preview.previousHours.after)}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-slate-500">משמרת פנויה</p>
                    )}
                  </div>
                  <div className="flex items-center text-slate-400">
                    <ArrowLeft className="h-5 w-5" aria-hidden />
                  </div>
                  <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3">
                    <p className="mb-1.5 text-[11px] font-semibold text-blue-700">
                      אחרי
                    </p>
                    {preview.next ? (
                      <>
                        <EmployeeLine employee={preview.next} />
                        {preview.nextFit && (
                          <p className="mt-2 text-[11px] text-slate-600">
                            שעות שבועיות: {formatHours(preview.nextFit.hours.before)} ←{" "}
                            {formatHours(preview.nextFit.hours.after)} מתוך{" "}
                            {formatHours(preview.nextFit.hours.target)}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-slate-600">משמרת פנויה</p>
                    )}
                  </div>
                </div>

                {preview.nextFit && (
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-700">
                        בדיקת התאמה
                      </p>
                      <FitBadge level={preview.nextFit.level} />
                    </div>
                    <ReasonList reasons={preview.nextFit.reasons} />
                  </div>
                )}

                {needsApproval && (
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-orange-300 bg-orange-50 p-3 text-sm text-orange-900">
                    <input
                      type="checkbox"
                      checked={approved}
                      onChange={(e) => setApproved(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-orange-600"
                    />
                    <span>
                      <span className="flex items-center gap-1 font-semibold">
                        <AlertTriangle className="h-4 w-4" aria-hidden />
                        נדרש אישור מנהל לחריגה
                      </span>
                      <span className="mt-0.5 block text-xs text-orange-800/90">
                        {preview.nextFit?.level === "grey"
                          ? "העובד לא הגיש זמינות למשמרת זו. אני מאשר לשבץ אותו בכל זאת (באחריות המנהל)."
                          : "אני מאשר את החריגה ומבין שהשיבוץ חורג מהדרישות המפורטות בבדיקת ההתאמה."}
                      </span>
                    </span>
                  </label>
                )}

                {preview.nextFit && !preview.nextFit.canAssign && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                    <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    לא ניתן להשלים את השיבוץ — קיימת מניעה קשיחה.
                  </div>
                )}

                <p className="flex items-start gap-1.5 text-[11px] text-slate-400">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  עד לאישור הסופי לא בוצע שינוי בסידור העבודה ולא נשלחה הודעה
                  לאף עובד.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 sm:flex-row sm:justify-between sm:px-5">
                <button
                  type="button"
                  onClick={() => setStep("select")}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  חזרה לבחירה
                </button>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    ביטול ההחלפה
                  </button>
                  <button
                    type="button"
                    disabled={!canConfirm}
                    onClick={() =>
                      onConfirm(selectedId === EMPTY_ID ? null : selectedId, approved)
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    <Send className="h-4 w-4" aria-hidden />
                    אישור סופי
                  </button>
                </div>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
