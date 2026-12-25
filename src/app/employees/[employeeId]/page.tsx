"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/components/workforce/api";
import { ACTIVITY_LABELS, EMPLOYMENT_LABELS, OPERATIONAL_LABELS, displayValue } from "@/components/personnel/labels";

const TABS = [
  ["identity", "IDENTITY"],
  ["employment", "EMPLOYMENT"],
  ["availability", "AVAILABILITY"],
  ["qualifications", "QUALIFICATIONS"],
  ["performance", "PERFORMANCE"],
  ["activity", "ACTIVITY"],
] as const;

type Profile = {
  employee: {
    id: string;
    personnelCode: string;
    fullName: string;
    employeeNumber: string | null;
    nationalId: string;
    personalPhone: string | null;
    operationalPhone: string | null;
    operationalPhoneApproved: boolean;
    homeAddress: string | null;
    emergencyContact: string | null;
    canViewEmergencyContact: boolean;
    roleTitle: string | null;
    homeUnitId: string | null;
    directManagerId: string | null;
    employmentStatus: string | null;
    startDate: string | null;
    employmentScope: string | null;
    employmentType: string | null;
    weeklyRestDay: number | null;
    email: string | null;
    birthDate: string | null;
    qualifications: string[];
    archived: boolean;
    operationalStatus: string;
  };
  units: Array<{ id: string; nameHe: string }>;
  managers: Array<{ id: string; fullName: string }>;
  availability: Array<{ id: string; workDate: string; startTime: string; endTime: string; status: string }>;
  leave: Array<{ id: string; kind: string; startsAt: string; endsAt: string; status: string }>;
  assignments: Array<{ id: string; label: string; unitName: string; state: string }>;
  attendance: { rows: number; lateMinutes: number; overtimeMinutes: number; absences: number };
  plannedHours: number;
  activity: Array<{ at: string; action: string; actor: string }>;
  canEdit: boolean;
};

export default function Page() {
  const params = useParams<{ employeeId: string }>();
  const [data, setData] = useState<Profile | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("identity");
  const [draft, setDraft] = useState<Profile["employee"] | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const next = await api<Profile>(`/api/v1/employees/${params.employeeId}`);
    setData(next);
    setDraft(next.employee);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [params.employeeId]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setError("");
    try {
      await api(`/api/v1/employees/${draft.id}`, { method: "PATCH", body: JSON.stringify(draft) });
      setMessage("הפרטים נשמרו.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "השמירה נכשלה.");
    }
  }

  if (!data || !draft) {
    return <main className="p-6 text-sm text-slate-500">{error || "טוען פרופיל..."}</main>;
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6">
      <Link href="/employees" className="text-sm text-sky-800">חזרה ל־PERSONNEL DIRECTORY</Link>
      <section className="mt-3 rounded-lg bg-[#0b1f3a] px-5 py-5 text-white">
        <p className="text-xs tracking-[0.18em] text-sky-200">EMPLOYEE PROFILE · PROFILE VIEW</p>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-white/10 text-lg">{draft.fullName.slice(0, 1)}</div>
          <div>
            <h1 className="text-2xl font-semibold">{draft.fullName}</h1>
            <p className="text-sm text-sky-100">PERSONNEL ID · {draft.personnelCode}</p>
          </div>
        </div>
        <p className="mt-3 text-sm text-sky-100">
          {draft.employmentStatus ? EMPLOYMENT_LABELS[draft.employmentStatus] : "סטטוס העסקה לא הוגדר"}
          {" · "}
          {OPERATIONAL_LABELS[draft.operationalStatus]}
        </p>
      </section>

      <div className="mt-4 flex gap-2 overflow-x-auto">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            className={`rounded-lg px-3 py-2 text-sm ${tab === id ? "bg-[#0b1f3a] text-white" : "border border-slate-200 bg-white"}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-3 text-sm text-emerald-700">{message}</p>}

      <form onSubmit={save} className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
        {tab === "identity" && (
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="שם מלא" value={draft.fullName} disabled={!data.canEdit} onChange={(value) => setDraft({ ...draft, fullName: value })} />
            <ReadField label="מספר עובד פנימי" value={draft.personnelCode} />
            <Field label="מספר עובד" value={draft.employeeNumber ?? ""} disabled={!data.canEdit} onChange={(value) => setDraft({ ...draft, employeeNumber: value })} />
            <ReadField label="תעודת זהות" value={draft.nationalId} />
            <Field label="טלפון" value={draft.personalPhone ?? ""} disabled={!data.canEdit} onChange={(value) => setDraft({ ...draft, personalPhone: value })} />
            <ReadField label='דוא"ל' value={draft.email ?? "לא הוזן"} />
            <ReadField label="תאריך יום הולדת" value={draft.birthDate ?? "לא הוזן"} />
            <Field label="טלפון מבצעי" value={draft.operationalPhone ?? ""} disabled={!data.canEdit} onChange={(value) => setDraft({ ...draft, operationalPhone: value })} />
            <Field label="כתובת" value={draft.homeAddress ?? ""} disabled={!data.canEdit} onChange={(value) => setDraft({ ...draft, homeAddress: value })} />
            {draft.canViewEmergencyContact ? (
              <Field label="איש קשר לחירום" value={draft.emergencyContact ?? ""} disabled={!data.canEdit} onChange={(value) => setDraft({ ...draft, emergencyContact: value })} />
            ) : (
              <ReadField label="איש קשר לחירום" value="מוצג בהרשאה מתאימה בלבד" />
            )}
          </div>
        )}

        {tab === "employment" && (
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="תפקיד" value={draft.roleTitle ?? ""} disabled={!data.canEdit} onChange={(value) => setDraft({ ...draft, roleTitle: value })} empty="לא הוגדר" />
            <label className="text-sm">
              אזור פעילות
              <select className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" disabled={!data.canEdit} value={draft.homeUnitId ?? ""} onChange={(event) => setDraft({ ...draft, homeUnitId: event.target.value })}>
                <option value="">לא הוגדר</option>
                {data.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.nameHe}</option>)}
              </select>
            </label>
            <label className="text-sm">
              מנהל ישיר
              <select className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" disabled={!data.canEdit} value={draft.directManagerId ?? ""} onChange={(event) => setDraft({ ...draft, directManagerId: event.target.value })}>
                <option value="">לא הוגדר</option>
                {data.managers.map((manager) => <option key={manager.id} value={manager.id}>{manager.fullName}</option>)}
              </select>
            </label>
            <Field label="תאריך תחילת עבודה" value={draft.startDate ?? ""} disabled={!data.canEdit} onChange={(value) => setDraft({ ...draft, startDate: value })} />
            <Field label="סוג העסקה" value={draft.employmentType ?? ""} disabled={!data.canEdit} onChange={(value) => setDraft({ ...draft, employmentType: value })} empty="לא הוגדר" />
            <Field label="היקף משרה" value={draft.employmentScope ?? ""} disabled={!data.canEdit} onChange={(value) => setDraft({ ...draft, employmentScope: value })} empty="לא הוגדר" />
            <label className="text-sm">
              סטטוס העסקה
              <select className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" disabled={!data.canEdit} value={draft.employmentStatus ?? ""} onChange={(event) => setDraft({ ...draft, employmentStatus: event.target.value })}>
                <option value="">לא הוגדר</option>
                {Object.entries(EMPLOYMENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
        )}

        {tab === "availability" && (
          <div className="space-y-4 text-sm">
            <p>זמינות תפעולית: {OPERATIONAL_LABELS[draft.operationalStatus]}</p>
            <Block title="חלונות זמינות" empty="לא הוגשו חלונות זמינות." rows={data.availability.map((row) => `${row.workDate} · ${row.startTime}–${row.endTime} · ${row.status}`)} />
            <Block title="שיבוצים" empty="אין שיבוצים." rows={data.assignments.map((row) => `${row.label} · ${row.unitName} · ${row.state === "published" ? "פורסם" : "טיוטה"}`)} />
            <Block title="היעדרויות" empty="אין היעדרויות רשומות." rows={data.leave.map((row) => `${row.kind} · ${row.startsAt} → ${row.endsAt} · ${row.status}`)} />
          </div>
        )}

        {tab === "qualifications" && (
          <div>
            {(draft.qualifications ?? []).length > 0 ? (
              <ul className="space-y-1 text-sm">
                {draft.qualifications.map((item) => <li key={item}>{item}</li>)}
              </ul>
            ) : (
              <>
                <p className="text-sm font-medium tracking-wide text-[#0b1f3a]">PENDING APPROVAL</p>
                <p className="mt-2 text-sm text-slate-600">QUALIFICATIONS · NOT CONFIGURED</p>
                <p className="mt-2 text-sm text-slate-500">לא נבחרו כישורים והסמכות לכרטיס זה.</p>
              </>
            )}
          </div>
        )}

        {tab === "performance" && (
          <div className="space-y-2 text-sm">
            <p>שיבוצים רשומים: {data.assignments.length}</p>
            <p>שעות מתוכננות: {data.plannedHours}</p>
            <p>דיווחי נוכחות: {data.attendance.rows}</p>
            <p>איחורים: {data.attendance.lateMinutes} דק׳ · שעות נוספות: {data.attendance.overtimeMinutes} דק׳ · היעדרויות: {data.attendance.absences}</p>
            <p className="text-slate-500">אין דירוג עובדים אוטומטי. מדדי ביצוע יוצגו רק אחרי הגדרה ואישור.</p>
          </div>
        )}

        {tab === "activity" && (
          <Block
            title="היסטוריית פעילות"
            empty="אין עדיין רישומי פעילות לכרטיס זה."
            rows={data.activity.map((row) => `${row.at} · ${ACTIVITY_LABELS[row.action] ?? row.action} · ${row.actor}`)}
          />
        )}

        {data.canEdit && (tab === "identity" || tab === "employment") && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-white">שמירה</button>
            <button
              type="button"
              className="rounded-lg border border-slate-200 px-4 py-2"
              onClick={() =>
                api(`/api/v1/employees/${draft.id}`, { method: "PATCH", body: JSON.stringify({ archived: !draft.archived }) })
                  .then(load)
                  .catch((err) => setError(err.message))
              }
            >
              {draft.archived ? "החזרה מארכיון" : "ארכוב"}
            </button>
          </div>
        )}
      </form>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled,
  empty = "לא הוזן",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  empty?: string;
}) {
  return (
    <label className="text-sm">
      {label}
      <input
        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
        value={value}
        placeholder={empty}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function ReadField({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-sm">
      <p className="text-slate-500">{label}</p>
      <p className="mt-1 rounded-lg bg-slate-50 px-3 py-2">{displayValue(value)}</p>
    </div>
  );
}

function Block({ title, rows, empty }: { title: string; rows: string[]; empty: string }) {
  return (
    <div>
      <h2 className="font-medium">{title}</h2>
      {rows.length === 0 ? <p className="text-slate-500">{empty}</p> : <ul>{rows.map((row) => <li key={row}>{row}</li>)}</ul>}
    </div>
  );
}
