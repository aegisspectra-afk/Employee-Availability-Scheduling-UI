"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { useSession } from "@/hooks/useSession";

type Employee = {
  id: string;
  fullName: string;
  employeeNumber: string | null;
  personalPhone: string | null;
  operationalPhone: string | null;
  operationalPhoneApproved: boolean;
  roleTitle: string | null;
  homeUnitId: string | null;
  employmentStatus: string | null;
  startDate: string | null;
  employmentScope: string | null;
  employmentType: string | null;
  weeklyRestDay: number | null;
  userId: string | null;
  nationalIdPresent: boolean;
};

const FIELDS: Array<[keyof Employee, string]> = [
  ["employeeNumber", "מספר עובד"],
  ["personalPhone", "טלפון אישי"],
  ["operationalPhone", "טלפון מבצעי"],
  ["roleTitle", "תפקיד"],
  ["homeUnitId", "יחידה"],
  ["employmentStatus", "סטטוס העסקה"],
  ["startDate", "תאריך תחילת עבודה"],
  ["employmentScope", "היקף משרה"],
  ["employmentType", "סוג העסקה"],
];

export default function Page() {
  const { user } = useSession();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selected, setSelected] = useState<Employee | null>(null);
  const [nationalId, setNationalId] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const data = await api<{ employees: Employee[] }>("/api/v1/employees");
    setEmployees(data.employees);
    if (selected) setSelected(data.employees.find((item) => item.id === selected.id) ?? null);
  }

  useEffect(() => {
    load().catch(() => setEmployees([]));
  }, []);

  return (
    <PageFrame title="עובדים">
      <p className="mb-3 text-sm text-slate-500">הכרטיסים מתחילים משם בלבד. שאר השדות ממולאים ידנית. תעודת זהות מלאה אינה מוצגת. הכשרות יוגדרו רק אחרי אישור קטגוריות.</p>
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="max-h-[70vh] overflow-auto rounded-2xl border bg-white">
          {employees.map((employee) => (
            <button key={employee.id} className="block w-full border-b px-3 py-2 text-right hover:bg-slate-50" onClick={() => setSelected(employee)}>
              {employee.fullName}
            </button>
          ))}
        </div>
        {selected && (
          <form
            className="rounded-2xl border bg-white p-4"
            onSubmit={async (event) => {
              event.preventDefault();
              await api(`/api/v1/employees/${selected.id}`, { method: "PATCH", body: JSON.stringify(selected) });
              await load();
              setMessage("הכרטיס נשמר.");
            }}
          >
            <h2 className="text-lg font-semibold">{selected.fullName}</h2>
            {FIELDS.map(([key, label]) => (
              <label key={key} className="mt-3 block text-sm">
                {label}
                <input
                  className="mt-1 w-full rounded border px-3 py-2"
                  value={(selected[key] as string | null) ?? ""}
                  onChange={(e) => setSelected({ ...selected, [key]: e.target.value })}
                />
              </label>
            ))}
            <label className="mt-3 block text-sm">
              יום מנוחה שבועי
              <select
                className="mt-1 w-full rounded border px-3 py-2"
                value={selected.weeklyRestDay ?? ""}
                onChange={(e) => setSelected({ ...selected, weeklyRestDay: e.target.value === "" ? null : Number(e.target.value) })}
              >
                <option value="">טרם הוגדר</option>
                {["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"].map((label, index) => (
                  <option key={label} value={index}>{label}</option>
                ))}
              </select>
            </label>
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.operationalPhoneApproved}
                onChange={(e) => setSelected({ ...selected, operationalPhoneApproved: e.target.checked })}
              />
              טלפון מבצעי מאושר למוקד
            </label>
            <p className="mt-3 text-sm text-slate-500">
              חשבון התחברות: {selected.userId ? "קיים" : "לא נוצר"}. תעודה: {selected.nationalIdPresent ? "נשמרה כגיבוב" : "לא הוזנה"}.
            </p>
            <button className="mt-4 rounded bg-slate-900 px-4 py-2 text-white">שמירה</button>
            {message && <p className="mt-2 text-sm text-emerald-700">{message}</p>}
          </form>
        )}
      </div>
      {selected && user?.capabilities.includes("employees.account.provision") && !selected.userId && (
        <form
          className="mt-4 max-w-md rounded-2xl border bg-white p-4"
          onSubmit={async (event) => {
            event.preventDefault();
            await api("/api/v1/accounts", {
              method: "POST",
              body: JSON.stringify({
                employeeId: selected.id,
                nationalId,
                temporaryPassword,
                role: "patrol_officer",
              }),
            });
            setNationalId("");
            setTemporaryPassword("");
            setMessage("החשבון נוצר. העובד יידרש להחליף סיסמה בכניסה הראשונה.");
            await load();
          }}
        >
          <h3 className="font-semibold">יצירת חשבון סייר</h3>
          <input className="mt-2 w-full rounded border px-3 py-2" placeholder="תעודת זהות" value={nationalId} onChange={(e) => setNationalId(e.target.value)} />
          <input className="mt-2 w-full rounded border px-3 py-2" placeholder="סיסמה זמנית" type="password" value={temporaryPassword} onChange={(e) => setTemporaryPassword(e.target.value)} />
          <button className="mt-3 rounded bg-slate-900 px-4 py-2 text-white">יצירת חשבון</button>
        </form>
      )}
    </PageFrame>
  );
}
