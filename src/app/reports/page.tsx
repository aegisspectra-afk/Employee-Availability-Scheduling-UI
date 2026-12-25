"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { AUDIT_ACTION_LABELS, COMPLIANCE_OUTCOME_LABELS, formatWhen, labelOf } from "@/components/personnel/labels";

export default function Page() {
  const [data, setData] = useState<{
    hoursByEmployee: Array<{
      fullName: string;
      plannedHours: number;
      actualHours: number;
      overtimeMinutes: number;
      lateMinutes: number;
      absences: number;
      leaveApproved: number;
    }>;
    leaveUsed: number;
    shortages: number;
    coverage: { shifts: number; covered: number; shortages: number };
    complianceExceptions: Array<{ at: string; action: string; outcome: string; ruleVersion: string; message: string }>;
    costNote: string;
  } | null>(null);
  useEffect(() => {
    api<NonNullable<typeof data>>("/api/v1/reports").then(setData).catch(() => setData(null));
  }, []);
  return (
    <PageFrame title="דוחות">
      {!data && <p>אין נתונים.</p>}
      {data && (
        <>
          <p>חופשות שאושרו: {data.leaveUsed}</p>
          <p>כיסוי משמרות: {data.coverage.covered} מתוך {data.coverage.shifts}. חוסרים: {data.shortages}</p>
          <p className="text-sm text-slate-500">{data.costNote}</p>
          <h2 className="mt-4 font-semibold">שעות, איחורים והיעדרויות</h2>
          <ul className="mt-2 text-sm">
            {data.hoursByEmployee.map((row) => (
              <li key={row.fullName}>
                {row.fullName}: מתוכנן {row.plannedHours} · בפועל {row.actualHours.toFixed(1)} · איחור {row.lateMinutes} דק׳ · נוספות {row.overtimeMinutes} דק׳ · היעדרויות {row.absences} · חופשות {row.leaveApproved}
              </li>
            ))}
          </ul>
          <h2 className="mt-4 font-semibold">חריגות מחוקי עבודה</h2>
          <ul className="text-sm">
            {data.complianceExceptions.map((row) => (
              <li key={row.at + row.action}>{formatWhen(row.at)} · {labelOf(COMPLIANCE_OUTCOME_LABELS, row.outcome)} · {row.ruleVersion === "il-baseline-2026-12" ? "גרסת בסיס" : row.ruleVersion} · {row.message || labelOf(AUDIT_ACTION_LABELS, row.action)}</li>
            ))}
          </ul>
        </>
      )}
    </PageFrame>
  );
}
