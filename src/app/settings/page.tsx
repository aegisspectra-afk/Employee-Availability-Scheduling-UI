"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

type Rules = {
  version: string;
  weeklyHours: number;
  dailyHoursMax: number;
  minRestHours: number;
  weeklyRestHours: number;
  patrolShiftHours: number;
  handoverMinutes: number;
  weeklyOvertimeCap: number;
};

export default function Page() {
  const [rules, setRules] = useState<Rules | null>(null);
  const [versions, setVersions] = useState<Array<{ version: string; effectiveFrom: string; approvedBy: string }>>([]);
  const [audit, setAudit] = useState<Array<{ at: string; action: string; detail: string }>>([]);
  const [accounts, setAccounts] = useState<Array<{ userId: string; displayName: string; role: string }>>([]);
  const [templates, setTemplates] = useState<Array<{ id: string; unitId: string; weekday: number; shiftType: string; startTime: string; endTime: string }>>([]);
  const [units, setUnits] = useState<Array<{ id: string; nameHe: string }>>([]);
  const [resetUserId, setResetUserId] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const auditData = await api<{ laborRules: Rules; audit: typeof audit }>("/api/v1/audit");
    setRules(auditData.laborRules);
    setAudit(auditData.audit);
    const ruleData = await api<{ versions: typeof versions }>("/api/v1/labor-rules");
    setVersions(ruleData.versions);
    const unitData = await api<{ templates: typeof templates; units: typeof units }>("/api/v1/units");
    setTemplates(unitData.templates);
    setUnits(unitData.units);
    try {
      const accountData = await api<{ accounts: typeof accounts }>("/api/v1/accounts");
      setAccounts(accountData.accounts);
      if (!resetUserId && accountData.accounts[0]) setResetUserId(accountData.accounts[0].userId);
    } catch {
      setAccounts([]);
    }
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  return (
    <PageFrame title="ניהול מערכת וחוקי עבודה">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {message && <p className="text-sm text-emerald-700">{message}</p>}
      <p className="mb-3 text-sm text-slate-500">ארגון 45 בלבד. לא הומצאו קודי סניפים, ניידות או קטגוריות הכשרה. סוג העבודה לצורך הפסקות טרם אושר, ולכן בדיקת הפסקות אינה נאכפת.</p>
      {rules && (
        <form
          className="grid max-w-xl gap-2 rounded-2xl border bg-white p-4"
          onSubmit={(event) => {
            event.preventDefault();
            api("/api/v1/labor-rules", { method: "PATCH", body: JSON.stringify(rules) })
              .then(() => {
                setMessage("גרסת החוקים נשמרה.");
                return load();
              })
              .catch((err) => setError(err.message));
          }}
        >
          <p className="font-medium">גרסה בתוקף: {rules.version}</p>
          {(
            [
              ["weeklyHours", "שבוע עבודה רגיל"],
              ["weeklyOvertimeCap", "תקרת שעות נוספות שבועית"],
              ["dailyHoursMax", "תקרת שעות יומית"],
              ["minRestHours", "מנוחה בין משמרות"],
              ["weeklyRestHours", "מנוחה שבועית"],
              ["patrolShiftHours", "משמרת סייר"],
              ["handoverMinutes", "חלון חילוף בדקות"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-sm">
              {label}
              <input
                className="mt-1 w-full rounded border px-3 py-2"
                type="number"
                value={rules[key]}
                onChange={(e) => setRules({ ...rules, [key]: Number(e.target.value) })}
              />
            </label>
          ))}
          <button className="rounded bg-slate-900 px-4 py-2 text-white">שמירת גרסה</button>
        </form>
      )}
      <h2 className="mt-6 font-semibold">גרסאות חוק</h2>
      <ul className="text-sm">
        {versions.map((row) => (
          <li key={row.version}>{row.version} · {row.effectiveFrom} · {row.approvedBy}</li>
        ))}
      </ul>
      <h2 className="mt-6 font-semibold">תבניות משמרת</h2>
      <ul className="max-h-48 overflow-auto text-sm">
        {templates.map((row) => (
          <li key={row.id}>
            {units.find((unit) => unit.id === row.unitId)?.nameHe ?? row.unitId} · {["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"][row.weekday]} · {row.shiftType === "morning" ? "בוקר" : row.shiftType === "afternoon" ? "צהריים" : "לילה"} · {row.startTime}–{row.endTime}
          </li>
        ))}
      </ul>
      {accounts.length > 0 && (
        <form
          className="mt-6 max-w-md rounded-2xl border bg-white p-4"
          onSubmit={(event) => {
            event.preventDefault();
            api("/api/v1/accounts", { method: "PATCH", body: JSON.stringify({ userId: resetUserId, temporaryPassword }) })
              .then(() => setMessage("הסיסמה אופסה. המשתמש יחליף אותה בכניסה הבאה."))
              .catch((err) => setError(err.message));
          }}
        >
          <h2 className="font-semibold">איפוס סיסמה</h2>
          <select className="mt-2 w-full rounded border px-3 py-2" value={resetUserId} onChange={(e) => setResetUserId(e.target.value)}>
            {accounts.map((account) => (
              <option key={account.userId} value={account.userId}>{account.displayName} · {{
                vp: "סמנכ״ל",
                national_ops_manager: "מנהל מבצעים ארצי",
                regional_ops_manager: "מנהל מבצעים מרחבי",
                patrol_manager: "מנהל סיור",
                patrol_officer: "סייר",
                control_room: "מוקד",
              }[account.role] ?? account.role}</option>
            ))}
          </select>
          <input className="mt-2 w-full rounded border px-3 py-2" type="password" placeholder="סיסמה זמנית" value={temporaryPassword} onChange={(e) => setTemporaryPassword(e.target.value)} />
          <button className="mt-3 rounded bg-slate-900 px-4 py-2 text-white">איפוס</button>
        </form>
      )}
      <h2 className="mt-6 font-semibold">יומן ביקורת</h2>
      <ul className="text-sm">
        {audit.map((row) => (
          <li key={row.at + row.action}>{row.at} · {{
            login: "התחברות",
            login_failed: "התחברות נכשלה",
            logout: "יציאה",
            assign: "שיבוץ",
            unassign: "הסרת שיבוץ",
            publish: "פרסום",
            leave_submit: "הגשת חופשה",
            leave_decide: "החלטת חופשה",
            swap_request: "בקשת החלפה",
            swap_peer_accept: "אישור עמית להחלפה",
            swap_approve: "אישור החלפה",
            swap_reject: "דחיית החלפה",
            attendance: "נוכחות",
            availability_submit: "הגשת זמינות",
            availability_constraint: "מגבלה מאושרת",
            employee_update: "עדכון כרטיס עובד",
            profile_update: "עדכון פרופיל",
            account_provision: "יצירת חשבון",
            password_reset: "איפוס סיסמה",
            labor_rules: "עדכון חוקי עבודה",
            day_structure: "שינוי מבנה יום",
            unit_address: "עדכון כתובת מבצעית",
            cancel_published_shift: "ביטול משמרת שפורסמה",
            delete_draft_shift: "מחיקת טיוטת משמרת",
          }[row.action] ?? row.action}</li>
        ))}
      </ul>
    </PageFrame>
  );
}
