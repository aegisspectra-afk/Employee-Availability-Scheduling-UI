"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/components/workforce/api";
import {
  AUTHORIZED_VEHICLES,
  MONTH_LABELS,
  PATROL_BODY,
  QUALIFICATIONS,
  WEEKDAY_LABELS,
  composeDate,
  missingRequiredFields,
  splitDate,
} from "@/lib/workforce/personnel-form";

type DateParts = { day: string; month: string; year: string };

type Card = {
  id: string;
  fullName: string;
  nationalId: string;
  email: string | null;
  personalPhone: string | null;
  startDate: string | null;
  birthDate: string | null;
  managementRole: boolean;
  dispatcher: boolean;
  primaryUnit: string | null;
  additionalUnits: string[];
  qualifications: string[];
  homeAddress: string | null;
  authorizedVehicles: string[];
  seniorityYears: number | null;
  minShifts: number | null;
  minWeekendShifts: number | null;
  targetShifts: number | null;
  maxShifts: number | null;
  maxHours: number | null;
  blockedWeekdays: number[];
  canWorkNights: boolean;
  canWorkWeekends: boolean;
  sabbathObserver: boolean;
  laborLawExempt: boolean;
  managerNotes: string | null;
  active: boolean;
  archived: boolean;
};

type Profile = {
  employee: Card;
  canEdit: boolean;
};

function textNumber(value: number | null | undefined) {
  return value == null ? "" : String(value);
}

export default function Page() {
  const params = useParams<{ employeeId: string }>();
  const [canEdit, setCanEdit] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const [start, setStart] = useState<DateParts>({ day: "", month: "", year: "" });
  const [birth, setBirth] = useState<DateParts>({ day: "", month: "", year: "" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [savedActive, setSavedActive] = useState(false);

  async function load() {
    const next = await api<Profile>(`/api/v1/employees/${params.employeeId}`);
    setCanEdit(next.canEdit);
    setCard(next.employee);
    setSavedActive(next.employee.active);
    setStart(splitDate(next.employee.startDate));
    setBirth(splitDate(next.employee.birthDate));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [params.employeeId]);

  function toggle(list: string[], value: string) {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!card) return;
    const startDate = composeDate(start.day, start.month, start.year);
    const missing = missingRequiredFields({
      fullName: card.fullName,
      phone: card.personalPhone ?? "",
      startDate,
    });
    if (missing.length > 0) {
      setError(`חסרים שדות חיוניים: ${missing.join(", ")}`);
      setMessage("");
      return;
    }
    setError("");
    try {
      await api(`/api/v1/employees/${card.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: card.fullName,
          nationalId: card.nationalId,
          email: card.email,
          personalPhone: card.personalPhone,
          startDate,
          birthDate: composeDate(birth.day, birth.month, birth.year),
          managementRole: card.managementRole,
          dispatcher: card.dispatcher,
          primaryUnit: card.primaryUnit,
          additionalUnits: card.additionalUnits,
          qualifications: card.qualifications,
          homeAddress: card.homeAddress,
          authorizedVehicles: card.authorizedVehicles,
          seniorityYears: card.seniorityYears,
          minShifts: card.minShifts,
          minWeekendShifts: card.minWeekendShifts,
          targetShifts: card.targetShifts,
          maxShifts: card.maxShifts,
          maxHours: card.maxHours,
          blockedWeekdays: card.blockedWeekdays,
          canWorkNights: card.canWorkNights,
          canWorkWeekends: card.canWorkWeekends,
          sabbathObserver: card.sabbathObserver,
          laborLawExempt: card.laborLawExempt,
          managerNotes: card.managerNotes,
          ...(card.active !== savedActive ? { active: card.active } : {}),
        }),
      });
      setMessage("הפרטים נשמרו.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "השמירה נכשלה.");
    }
  }

  async function sendJoinMessage() {
    if (!card) return;
    setError("");
    setMessage("");
    try {
      await api(`/api/v1/employees/${card.id}/join-message`, { method: "POST" });
      setMessage("הודעת ההצטרפות נשלחה.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "שליחת ההודעה נכשלה.");
    }
  }

  if (!card) {
    return <main className="p-6 text-sm text-slate-500">{error || "טוען כרטיס עובד..."}</main>;
  }

  const missing = missingRequiredFields({
    fullName: card.fullName,
    phone: card.personalPhone ?? "",
    startDate: composeDate(start.day, start.month, start.year),
  });

  return (
    <main className="min-h-dvh bg-[#F5F7FA]">
      <form onSubmit={save} className="mx-auto w-full max-w-3xl px-4 py-5">
        <Link href="/employees" className="text-sm text-[#1769AA]">חזרה לרשימת העובדים</Link>
        <section className="mt-3 rounded-[8px] border border-[#E5EAF0] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-semibold text-[#0D203B]">כרטיס עובד</h1>
            {canEdit && (
              <button type="button" className="h-10 rounded-[8px] border border-[#E5EAF0] px-3 text-sm" onClick={() => void sendJoinMessage()}>
                שלח הודעת הצטרפות
              </button>
            )}
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          {message && <p className="mt-3 text-sm text-emerald-700">{message}</p>}

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Field label="שם מלא *" value={card.fullName} disabled={!canEdit} onChange={(fullName) => setCard({ ...card, fullName })} />
            <Field label="מספר ת.ז" value={card.nationalId} disabled={!canEdit} onChange={(nationalId) => setCard({ ...card, nationalId })} />
            <Field label='דוא"ל' value={card.email ?? ""} disabled={!canEdit} onChange={(email) => setCard({ ...card, email })} />
            <Field label="טלפון *" value={card.personalPhone ?? ""} disabled={!canEdit} onChange={(personalPhone) => setCard({ ...card, personalPhone })} />
          </div>

          <DateFields label="תאריך תחילת עבודה *" value={start} disabled={!canEdit} onChange={setStart} years={yearRange(2018, 2032)} />
          <DateFields label="תאריך יום הולדת" value={birth} disabled={!canEdit} onChange={setBirth} years={yearRange(1950, 2012)} />

          <div className="mt-4 flex flex-wrap gap-4">
            <Check label="תפקיד ניהולי" checked={card.managementRole} disabled={!canEdit} onChange={(managementRole) => setCard({ ...card, managementRole })} />
            <Check label="מוקדן" checked={card.dispatcher} disabled={!canEdit} onChange={(dispatcher) => setCard({ ...card, dispatcher })} />
          </div>

          <label className="mt-4 block text-sm">
            יחידה ראשית
            <select
              className="mt-1 h-10 w-full rounded-[8px] border border-[#E5EAF0] px-3"
              disabled={!canEdit}
              value={card.primaryUnit ?? ""}
              onChange={(event) => setCard({ ...card, primaryUnit: event.target.value || null })}
            >
              <option value="">לא הוגדר</option>
              <option value={PATROL_BODY}>{PATROL_BODY}</option>
            </select>
          </label>

          <fieldset className="mt-4">
            <legend className="text-sm font-medium">יחידות נוספות</legend>
            <Check
              label={PATROL_BODY}
              checked={card.additionalUnits.includes(PATROL_BODY)}
              disabled={!canEdit}
              onChange={() => setCard({ ...card, additionalUnits: toggle(card.additionalUnits, PATROL_BODY) })}
            />
          </fieldset>

          <fieldset className="mt-4">
            <legend className="text-sm font-medium">כישורים והסמכות</legend>
            <div className="mt-2 grid gap-1 sm:grid-cols-2">
              {QUALIFICATIONS.map((item) => (
                <Check
                  key={item}
                  label={item}
                  checked={card.qualifications.includes(item)}
                  disabled={!canEdit}
                  onChange={() => setCard({ ...card, qualifications: toggle(card.qualifications, item) })}
                />
              ))}
            </div>
          </fieldset>

          <label className="mt-4 block text-sm">
            כתובת מגורים
            <input
              className="mt-1 h-10 w-full rounded-[8px] border border-[#E5EAF0] px-3"
              placeholder="לדוגמה: הרצל 10, תל אביב"
              disabled={!canEdit}
              value={card.homeAddress ?? ""}
              onChange={(event) => setCard({ ...card, homeAddress: event.target.value })}
            />
            <span className="mt-1 block text-xs text-slate-500">הכתובת מוצגת לסיירים אחרים בסידור העבודה שלהם</span>
          </label>

          <fieldset className="mt-4">
            <legend className="text-sm font-medium">ניידות מורשות לשיבוץ</legend>
            <div className="mt-2 grid gap-1 sm:grid-cols-2">
              {AUTHORIZED_VEHICLES.map((item) => (
                <Check
                  key={item}
                  label={item}
                  checked={card.authorizedVehicles.includes(item)}
                  disabled={!canEdit}
                  onChange={() => setCard({ ...card, authorizedVehicles: toggle(card.authorizedVehicles, item) })}
                />
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">ללא בחירה, הסייר יכול להשתבץ בכל הניידות. השיבוץ האוטומטי יכבד את ההגבלה, ושיבוץ ידני עדיין אפשרי.</p>
          </fieldset>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <Field label="ותק (שנים)" value={textNumber(card.seniorityYears)} disabled={!canEdit} onChange={(value) => setCard({ ...card, seniorityYears: value === "" ? null : Number(value) })} />
            <Field label="מינימום משמרות" value={textNumber(card.minShifts)} disabled={!canEdit} onChange={(value) => setCard({ ...card, minShifts: value === "" ? null : Number(value) })} />
            <Field label="מינימום משמרות סוף שבוע" value={textNumber(card.minWeekendShifts)} disabled={!canEdit} onChange={(value) => setCard({ ...card, minWeekendShifts: value === "" ? null : Number(value) })} />
            <Field label="יעד משמרות" value={textNumber(card.targetShifts)} disabled={!canEdit} onChange={(value) => setCard({ ...card, targetShifts: value === "" ? null : Number(value) })} />
            <Field label="מקסימום משמרות" value={textNumber(card.maxShifts)} disabled={!canEdit} onChange={(value) => setCard({ ...card, maxShifts: value === "" ? null : Number(value) })} />
            <Field label="מקסימום שעות" value={textNumber(card.maxHours)} disabled={!canEdit} onChange={(value) => setCard({ ...card, maxHours: value === "" ? null : Number(value) })} />
          </div>
          <p className="mt-2 text-xs text-slate-500">דרישה מינימלית לסימון זמינות בשישי/שבת בהגשה. לא חל כשמנהל מגיש בשם העובד</p>

          <fieldset className="mt-4">
            <legend className="text-sm font-medium">אילוצים קבועים — ימים שאינו יכול לעבוד</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {WEEKDAY_LABELS.map((label, day) => (
                <Check
                  key={label}
                  label={label}
                  checked={card.blockedWeekdays.includes(day)}
                  disabled={!canEdit}
                  onChange={() =>
                    setCard({
                      ...card,
                      blockedWeekdays: card.blockedWeekdays.includes(day)
                        ? card.blockedWeekdays.filter((item) => item !== day)
                        : [...card.blockedWeekdays, day],
                    })
                  }
                />
              ))}
            </div>
          </fieldset>

          <div className="mt-4 space-y-2">
            <Check label="יכול לעבוד לילות" checked={card.canWorkNights} disabled={!canEdit} onChange={(canWorkNights) => setCard({ ...card, canWorkNights })} />
            <Check label="יכול לעבוד סופי שבוע" checked={card.canWorkWeekends} disabled={!canEdit} onChange={(canWorkWeekends) => setCard({ ...card, canWorkWeekends })} />
            <Check label="שומר שבת (ללא שיבוץ משכניסת שבת עד צאתה)" checked={card.sabbathObserver} disabled={!canEdit} onChange={(sabbathObserver) => setCard({ ...card, sabbathObserver })} />
            <Check label="עובד פעיל" checked={card.active} disabled={!canEdit} onChange={(active) => setCard({ ...card, active })} />
            <Check label="פטור מחוקי עבודה — שיבוץ ללא מגבלות (מנוחה, חפיפה, מכסות שבועיות, כמה משמרות ביום)" checked={card.laborLawExempt} disabled={!canEdit} onChange={(laborLawExempt) => setCard({ ...card, laborLawExempt })} />
          </div>

          <label className="mt-4 block text-sm">
            הערות מנהל
            <textarea
              className="mt-1 w-full rounded-[8px] border border-[#E5EAF0] px-3 py-2"
              rows={3}
              disabled={!canEdit}
              value={card.managerNotes ?? ""}
              onChange={(event) => setCard({ ...card, managerNotes: event.target.value })}
            />
          </label>

          {missing.length > 0 && (
            <p className="mt-3 text-sm text-amber-800">חסרים שדות חיוניים: שם מלא, טלפון, תאריך תחילת עבודה</p>
          )}
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          {message && <p className="mt-2 text-sm text-emerald-700">{message}</p>}

          {canEdit && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="h-10 rounded-[8px] bg-[#1769AA] px-4 text-sm font-semibold text-white">שמור</button>
              <button
                type="button"
                className="h-10 rounded-[8px] border border-[#E5EAF0] px-4 text-sm"
                onClick={() =>
                  api(`/api/v1/employees/${card.id}`, { method: "PATCH", body: JSON.stringify({ archived: !card.archived }) })
                    .then(load)
                    .catch((err) => setError(err.message))
                }
              >
                {card.archived ? "החזרה מארכיון" : "ארכוב"}
              </button>
            </div>
          )}
        </section>
      </form>
    </main>
  );
}

function yearRange(from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, index) => String(to - index));
}

function Field({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <label className="block text-sm">
      {label}
      <input
        className="mt-1 h-10 w-full rounded-[8px] border border-[#E5EAF0] px-3"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function DateFields({
  label,
  value,
  onChange,
  years,
  disabled,
}: {
  label: string;
  value: DateParts;
  onChange: (value: DateParts) => void;
  years: string[];
  disabled: boolean;
}) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm">{label}</legend>
      <div className="mt-1 grid grid-cols-3 gap-2">
        <select aria-label={`${label} יום`} disabled={disabled} className="h-10 rounded-[8px] border border-[#E5EAF0] px-3" value={value.day} onChange={(event) => onChange({ ...value, day: event.target.value })}>
          <option value="">יום</option>
          {Array.from({ length: 31 }, (_, index) => String(index + 1)).map((day) => <option key={day} value={day}>{day}</option>)}
        </select>
        <select aria-label={`${label} חודש`} disabled={disabled} className="h-10 rounded-[8px] border border-[#E5EAF0] px-3" value={value.month} onChange={(event) => onChange({ ...value, month: event.target.value })}>
          <option value="">חודש</option>
          {MONTH_LABELS.map((month, index) => <option key={month} value={String(index + 1)}>{month}</option>)}
        </select>
        <select aria-label={`${label} שנה`} disabled={disabled} className="h-10 rounded-[8px] border border-[#E5EAF0] px-3" value={value.year} onChange={(event) => onChange({ ...value, year: event.target.value })}>
          <option value="">שנה</option>
          {years.map((year) => <option key={year} value={year}>{year}</option>)}
        </select>
      </div>
    </fieldset>
  );
}

function Check({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}
