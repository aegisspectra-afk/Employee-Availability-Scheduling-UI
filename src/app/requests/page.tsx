"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/components/workforce/api";
import { WeeklyMatrix } from "@/components/availability/WeeklyMatrix";
import { personnelNumber, formatWhen, LEAVE_KIND_LABELS, labelOf } from "@/components/personnel/labels";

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
import { answeredCount, type AvailabilityCell } from "@/lib/workforce/availability-cycle";

type Row = {
  employeeId: string;
  fullName: string;
  personnelCode: string;
  status: string;
  submissionType: string | null;
  submittedAt: string | null;
  answered: number;
};

type Summary = {
  cycle: { weekStart: string; weekEnd: string; deadlineAt: string };
  window: { employeeEditable: boolean };
  expected: number;
  submitted: number;
  pending: number;
  completion: number;
  rows: Row[];
};

type Detail = {
  employee: { id: string; fullName: string };
  cells: AvailabilityCell[];
  status: string;
  history: Array<{ id: string; action: string; actorId: string; createdAt: string }>;
};

const STATUS_LABEL: Record<string, string> = {
  draft: "ממתין",
  submitted: "הוגש",
  locked: "הוגש",
  late: "באיחור",
};

const TYPE_LABEL: Record<string, string> = {
  self_submitted: "הוגש על ידי העובד",
  manager_submitted: "הוגש על ידי מנהל",
  manager_modified: "שונה על ידי מנהל",
};

const ACTION_LABEL: Record<string, string> = {
  availability_draft: "שמירת טיוטה",
  availability_submit: "הגשת זמינות",
  availability_manager_submit: "הגשה בשם עובד",
  availability_manager_edit: "שינוי על ידי מנהל",
  availability_reopen: "פתיחה מחדש",
};

export default function Page() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [cells, setCells] = useState<AvailabilityCell[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [legacy, setLegacy] = useState<{
    availability: Array<{ id: string; employeeId: string; employeeName: string; workDate: string; startTime: string; endTime: string; status: string }>;
    employees: Array<{ id: string; fullName: string }>;
    approvedLeave: Array<{ id: string; employeeName: string; startsAt: string; endsAt: string; kind: string }>;
  } | null>(null);
  const [constraintEmployeeId, setConstraintEmployeeId] = useState("");
  const [constraintDate, setConstraintDate] = useState("");

  async function load() {
    const next = await api<Summary>("/api/v1/availability-submissions");
    setSummary(next);
    const previous = await api<NonNullable<typeof legacy>>("/api/v1/availability");
    setLegacy(previous);
    if (!constraintEmployeeId && previous.employees[0]) setConstraintEmployeeId(previous.employees[0].id);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
    const timer = window.setInterval(() => {
      load().catch(() => undefined);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const rows = useMemo(() => {
    return (summary?.rows ?? []).filter((row) => {
      if (query && !row.fullName.includes(query.trim())) return false;
      if (filter === "submitted") return row.status === "submitted" || row.status === "locked";
      if (filter === "pending") return row.status === "draft";
      if (filter === "manager") return row.submissionType === "manager_submitted" || row.submissionType === "manager_modified";
      if (filter === "late") return row.status === "late";
      return true;
    });
  }, [summary, query, filter]);

  async function openEmployee(employeeId: string) {
    const next = await api<Detail>(`/api/v1/availability-submissions?employeeId=${employeeId}`);
    setDetail(next);
    setCells(next.cells);
    setMessage("");
  }

  async function submitOnBehalf() {
    if (!detail) return;
    setError("");
    try {
      await api("/api/v1/availability-submissions", {
        method: "POST",
        body: JSON.stringify({ employeeId: detail.employee.id, cells }),
      });
      setConfirm(false);
      setMessage("ההגשה נשמרה.");
      await openEmployee(detail.employee.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ההגשה נכשלה.");
    }
  }

  if (!summary) return <main className="px-4 py-6 text-sm text-slate-500">{error || "טוען הגשות..."}</main>;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-5">
      <section className="rounded-[8px] bg-[#0D203B] px-4 py-4 text-white">
        <p className="text-xs text-sky-100">בקרת הגשות שבועית</p>
        <h1 className="mt-1 text-xl font-semibold">מעקב זמינות</h1>
        <p className="mt-2 text-sm text-sky-100">
          {dayLabel(summary.cycle.weekStart)} – {dayLabel(summary.cycle.weekEnd)} · מועד אחרון {deadlineLabel(summary.cycle.deadlineAt)}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          <Metric label="צפויים" value={summary.expected} />
          <Metric label="הוגשו" value={summary.submitted} />
          <Metric label="ממתינים" value={summary.pending} />
          <Metric label="השלמה" value={`${summary.completion}%`} />
        </div>
      </section>

      <div className="mt-3 flex flex-wrap gap-2">
        <input className="h-9 rounded-[8px] border border-[#E5EAF0] px-3 text-sm" placeholder="חיפוש עובד" value={query} onChange={(event) => setQuery(event.target.value)} />
        <select className="h-9 rounded-[8px] border border-[#E5EAF0] px-3 text-sm" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="all">כל ההגשות</option>
          <option value="submitted">הוגש</option>
          <option value="pending">ממתין</option>
          <option value="manager">הוגש על ידי מנהל</option>
          <option value="late">באיחור</option>
        </select>
        <a className="inline-flex h-9 items-center rounded-[8px] border border-[#E5EAF0] px-3 text-sm" href="/api/v1/availability-submissions/export">
          ייצוא
        </a>
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-3 text-sm text-emerald-700">{message}</p>}

      <ul className="mt-3 space-y-2">
        {rows.map((row) => (
          <li key={row.employeeId}>
            <button type="button" onClick={() => openEmployee(row.employeeId).catch((err) => setError(err.message))} className="flex w-full items-center justify-between rounded-[8px] border border-[#E5EAF0] bg-white px-3 py-3 text-right">
              <span>
                <span className="block font-semibold text-[#0D203B]">{row.fullName}</span>
                <span className="block text-xs text-slate-500">
                  {personnelNumber(row.personnelCode)}
                  {row.submissionType ? ` · ${TYPE_LABEL[row.submissionType]}` : ""}
                  {row.submittedAt ? ` · ${formatWhen(row.submittedAt)}` : ""}
                </span>
              </span>
              <span className="text-sm text-slate-600">{STATUS_LABEL[row.status] ?? row.status}</span>
            </button>
          </li>
        ))}
      </ul>

      {detail && (
        <section className="mt-4 rounded-[8px] border border-[#E5EAF0] bg-white p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-semibold text-[#0D203B]">{detail.employee.fullName}</h2>
            <button type="button" className="text-sm text-slate-500" onClick={() => setDetail(null)}>סגירה</button>
          </div>
          <WeeklyMatrix weekStart={summary.cycle.weekStart} cells={cells} disabled={false} onChange={setCells} />
          <p className="mt-2 text-sm text-slate-600">סומנו {answeredCount(cells)}/21</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={answeredCount(cells) < 21} onClick={() => setConfirm(true)} className="h-10 rounded-[8px] bg-[#1769AA] px-4 text-sm font-semibold text-white disabled:opacity-50">
              הגשה בשם העובד
            </button>
            <button
              type="button"
              className="h-10 rounded-[8px] border border-[#E5EAF0] px-4 text-sm"
              onClick={() =>
                api("/api/v1/availability-submissions", { method: "POST", body: JSON.stringify({ employeeId: detail.employee.id, action: "reopen" }) })
                  .then(() => openEmployee(detail.employee.id))
                  .then(load)
                  .catch((err) => setError(err.message))
              }
            >
              פתיחה מחדש
            </button>
          </div>
          <h3 className="mt-4 text-sm font-semibold">היסטוריית שינויים</h3>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            {detail.history.length === 0 && <li>אין היסטוריה עדיין.</li>}
            {detail.history.map((item) => (
              <li key={item.id}>{formatWhen(item.createdAt)} · {ACTION_LABEL[item.action] ?? item.action}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <h2 className="font-semibold text-[#0D203B]">מגבלות שאושרו</h2>
        <ul className="mt-2 text-sm text-slate-600">
          {(legacy?.availability ?? []).filter((row) => row.status === "approved_constraint").map((row) => (
            <li key={row.id}>{row.employeeName} · {dayLabel(row.workDate)} · {row.startTime}–{row.endTime}</li>
          ))}
        </ul>
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            api("/api/v1/availability", {
              method: "PATCH",
              body: JSON.stringify({ employeeId: constraintEmployeeId, workDate: constraintDate, startTime: "00:00", endTime: "23:59" }),
            }).then(load).catch((err) => setError(err.message));
          }}
        >
          <select className="h-9 rounded-[8px] border border-[#E5EAF0] px-3 text-sm" value={constraintEmployeeId} onChange={(event) => setConstraintEmployeeId(event.target.value)}>
            {legacy?.employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.fullName}</option>)}
          </select>
          <input className="h-9 rounded-[8px] border border-[#E5EAF0] px-3 text-sm" type="date" value={constraintDate} onChange={(event) => setConstraintDate(event.target.value)} />
          <button className="h-9 rounded-[8px] bg-[#0D203B] px-3 text-sm text-white">אישור מגבלה ליום</button>
        </form>
        <h2 className="mt-4 font-semibold text-[#0D203B]">היעדרויות רשמיות</h2>
        <ul className="mt-2 text-sm text-slate-600">
          {(legacy?.approvedLeave ?? []).map((row) => (
            <li key={row.id}>{row.employeeName} · {labelOf(LEAVE_KIND_LABELS, row.kind)} · {formatWhen(row.startsAt)}</li>
          ))}
        </ul>
      </section>

      {confirm && detail && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-[8px] bg-white p-4">
            <p className="font-semibold text-[#0D203B]">אתה עומד להגיש זמינות בשם {detail.employee.fullName}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" className="h-10 rounded-[8px] bg-[#1769AA] px-4 text-sm font-semibold text-white" onClick={submitOnBehalf}>אישור ושליחה</button>
              <button type="button" className="h-10 rounded-[8px] border border-[#E5EAF0] px-4 text-sm" onClick={() => setConfirm(false)}>חזרה</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-[8px] border border-white/10 bg-white/5 px-3 py-2">
      <p className="text-[10px] text-sky-100">{label}</p>
      <p className="text-lg font-semibold leading-none">{value}</p>
    </div>
  );
}
