"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { api } from "@/components/workforce/api";
import { WeeklyMatrix } from "@/components/availability/WeeklyMatrix";
import { answeredCount, type AvailabilityCell } from "@/lib/workforce/availability-cycle";

function dayLabel(value: string) {
  const [year, month, day] = value.split("-");
  return `${Number(day)}.${Number(month)}.${year}`;
}

function deadlineLabel(value: string) {
  return new Date(value).toLocaleString("he-IL", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type Payload = {
  cycle: { weekStart: string; weekEnd: string; deadlineAt: string };
  window: { employeeEditable: boolean; open: boolean };
  serverNow: string;
  submission: { id: string; status: string; submittedAt: string | null } | null;
  cells: AvailabilityCell[];
  status: string;
};

const STATUS_LABEL: Record<string, string> = {
  draft: "טיוטה",
  submitted: "הוגש",
  locked: "נעול",
  late: "באיחור",
};

export default function Page() {
  const reduceMotion = useReducedMotion();
  const [data, setData] = useState<Payload | null>(null);
  const [cells, setCells] = useState<AvailabilityCell[]>([]);
  const [saveState, setSaveState] = useState("");
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [success, setSuccess] = useState<{ id: string; at: string } | null>(null);
  const saveTimer = useRef<number | null>(null);
  const saveChain = useRef(Promise.resolve());

  async function load() {
    const next = await api<Payload>("/api/v1/availability-submissions");
    setData(next);
    setCells(next.cells);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  const answered = useMemo(() => answeredCount(cells), [cells]);
  const editable = Boolean(data?.window.employeeEditable);

  function queueSave(next: AvailabilityCell[]) {
    setCells(next);
    if (!editable) return;
    setSaveState("שומר...");
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveChain.current = saveChain.current
        .then(() => api("/api/v1/availability-submissions", { method: "PUT", body: JSON.stringify({ cells: next }) }))
        .then(() => setSaveState("נשמר"))
        .catch((err) => {
          setSaveState("");
          setError(err.message);
        });
    }, 450);
  }

  async function submit() {
    setError("");
    try {
      const result = await api<{ submission: { id: string; submittedAt: string } }>("/api/v1/availability-submissions", {
        method: "POST",
        body: JSON.stringify({ cells }),
      });
      setConfirmOpen(false);
      setSuccess({ id: result.submission.id, at: result.submission.submittedAt });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ההגשה נכשלה.");
    }
  }

  if (!data) {
    return <main className="px-4 py-6 text-sm text-slate-500">{error || "טוען זמינות..."}</main>;
  }

  const available = cells.filter((cell) => cell.status === "available").length;
  const unavailable = cells.filter((cell) => cell.status === "unavailable").length;

  return (
    <motion.main
      className="mx-auto w-full max-w-5xl px-4 py-5"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <section className="rounded-[8px] bg-[#0D203B] px-4 py-4 text-white">
        <p className="text-xs text-sky-100">הגשת זמינות שבועית</p>
        <h1 className="mt-1 text-xl font-semibold">זמינות לשבוע הבא</h1>
        <p className="mt-2 text-sm text-sky-100">
          {dayLabel(data.cycle.weekStart)} – {dayLabel(data.cycle.weekEnd)} · שעון ישראל
        </p>
        <p className="mt-1 text-sm">מועד אחרון: יום רביעי · 10:00 · {deadlineLabel(data.cycle.deadlineAt)}</p>
        <p className="mt-1 text-sm">סטטוס: {STATUS_LABEL[data.status] ?? data.status}</p>
      </section>

      {success && (
        <div className="mt-4 rounded-[8px] border border-[#16A36A] bg-white px-4 py-4">
          <p className="font-semibold text-[#16A36A]">הזמינות הוגשה</p>
          <p className="mt-1 text-sm text-slate-600">מזהה הגשה: {success.id}</p>
          <p className="text-sm text-slate-600">נשלח ב־{deadlineLabel(success.at)}</p>
        </div>
      )}

      <div className="mt-4">
        <WeeklyMatrix weekStart={data.cycle.weekStart} cells={cells} disabled={!editable} onChange={queueSave} />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <p>התקדמות מילוי {answered}/21</p>
        <p>{saveState}</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E5EAF0]">
        <div className="h-full bg-[#1769AA] transition-all duration-200 motion-reduce:transition-none" style={{ width: `${(answered / 21) * 100}%` }} />
      </div>

      {!editable && <p className="mt-3 text-sm text-slate-600">המועד עבר. אפשר לצפות בהגשה בלבד.</p>}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <button
        type="button"
        disabled={!editable || answered < 21}
        onClick={() => setConfirmOpen(true)}
        className="mt-4 h-10 rounded-[8px] bg-[#1769AA] px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        הגש זמינות
      </button>

      {confirmOpen && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-[8px] bg-white p-4">
            <h2 className="text-lg font-semibold text-[#0D203B]">אישור הגשה</h2>
            <p className="mt-2 text-sm text-slate-600">השבוע: {dayLabel(data.cycle.weekStart)} – {dayLabel(data.cycle.weekEnd)}</p>
            <p className="text-sm text-slate-600">משמרות זמינות: {available}</p>
            <p className="text-sm text-slate-600">משמרות לא זמינות: {unavailable}</p>
            <p className="mt-2 text-sm">המידע נכון ואני מאשר את ההגשה.</p>
            <div className="mt-4 flex gap-2">
              <button type="button" className="h-10 rounded-[8px] bg-[#1769AA] px-4 text-sm font-semibold text-white" onClick={submit}>
                אישור ושליחה
              </button>
              <button type="button" className="h-10 rounded-[8px] border border-[#E5EAF0] px-4 text-sm" onClick={() => setConfirmOpen(false)}>
                חזרה
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.main>
  );
}
