"use client";

import { FormEvent, useState } from "react";
import { api } from "@/components/workforce/api";
import {
  AUTHORIZED_VEHICLES,
  NEW_PERSONNEL_DEFAULTS,
  PATROL_BODY,
  MONTH_LABELS,
  QUALIFICATIONS,
  WEEKDAY_LABELS,
  composeDate,
  missingRequiredFields,
} from "@/lib/workforce/personnel-form";

type DateParts = { day: string; month: string; year: string };

const EMPTY_DATE: DateParts = { day: "", month: "", year: "" };

export function AddPersonnelDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (id: string) => void }) {
  const [fullName, setFullName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [start, setStart] = useState<DateParts>(EMPTY_DATE);
  const [birth, setBirth] = useState<DateParts>(EMPTY_DATE);
  const [managementRole, setManagementRole] = useState(false);
  const [dispatcher, setDispatcher] = useState(false);
  const [primaryUnit, setPrimaryUnit] = useState("");
  const [additionalUnits, setAdditionalUnits] = useState<string[]>([]);
  const [qualifications, setQualifications] = useState<string[]>([]);
  const [homeAddress, setHomeAddress] = useState("");
  const [vehicles, setVehicles] = useState<string[]>([]);
  const [seniorityYears, setSeniorityYears] = useState("");
  const [minShifts, setMinShifts] = useState(String(NEW_PERSONNEL_DEFAULTS.minShifts));
  const [minWeekendShifts, setMinWeekendShifts] = useState(String(NEW_PERSONNEL_DEFAULTS.minWeekendShifts));
  const [targetShifts, setTargetShifts] = useState(String(NEW_PERSONNEL_DEFAULTS.targetShifts));
  const [maxShifts, setMaxShifts] = useState(String(NEW_PERSONNEL_DEFAULTS.maxShifts));
  const [maxHours, setMaxHours] = useState(String(NEW_PERSONNEL_DEFAULTS.maxHours));
  const [blockedWeekdays, setBlockedWeekdays] = useState<number[]>([]);
  const [canWorkNights, setCanWorkNights] = useState(false);
  const [canWorkWeekends, setCanWorkWeekends] = useState(false);
  const [sabbathObserver, setSabbathObserver] = useState(false);
  const [active, setActive] = useState(true);
  const [laborLawExempt, setLaborLawExempt] = useState(false);
  const [managerNotes, setManagerNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const startDate = composeDate(start.day, start.month, start.year);
  const missing = missingRequiredFields({ fullName, phone, startDate });

  function toggle(list: string[], value: string, setList: (next: string[]) => void) {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (missing.length > 0) {
      setError("");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const created = await api<{ id: string }>("/api/v1/employees", {
        method: "POST",
        body: JSON.stringify({
          fullName,
          nationalId,
          email,
          personalPhone: phone,
          startDate,
          birthDate: composeDate(birth.day, birth.month, birth.year),
          managementRole,
          dispatcher,
          primaryUnit,
          additionalUnits,
          qualifications,
          homeAddress,
          authorizedVehicles: vehicles,
          seniorityYears,
          minShifts,
          minWeekendShifts,
          targetShifts,
          maxShifts,
          maxHours,
          blockedWeekdays,
          canWorkNights,
          canWorkWeekends,
          sabbathObserver,
          active,
          laborLawExempt,
          managerNotes,
        }),
      });
      onSaved(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "השמירה נכשלה.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <form onSubmit={onSubmit} className="my-6 w-full max-w-3xl rounded-lg bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#0b1f3a]">עובד חדש</h2>
          <button type="button" className="text-sm text-slate-500" onClick={onClose}>סגירה</button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="שם מלא *" value={fullName} onChange={setFullName} />
          <Field label="מספר ת.ז" value={nationalId} onChange={setNationalId} />
          <Field label='דוא"ל' value={email} onChange={setEmail} />
          <Field label="טלפון *" value={phone} onChange={setPhone} />
        </div>

        <DateFields label="תאריך תחילת עבודה *" value={start} onChange={setStart} years={yearRange(2018, 2032)} />
        <DateFields label="תאריך יום הולדת" value={birth} onChange={setBirth} years={yearRange(1950, 2012)} />

        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <Check label="תפקיד ניהולי" checked={managementRole} onChange={setManagementRole} />
          <Check label="מוקדן" checked={dispatcher} onChange={setDispatcher} />
        </div>

        <label className="mt-4 block text-sm">
          יחידה ראשית
          <select className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" value={primaryUnit} onChange={(event) => setPrimaryUnit(event.target.value)}>
            <option value="">ללא בחירה</option>
            <option value={PATROL_BODY}>{PATROL_BODY}</option>
          </select>
        </label>

        <fieldset className="mt-4">
          <legend className="text-sm font-medium">יחידות נוספות</legend>
          <Check label={PATROL_BODY} checked={additionalUnits.includes(PATROL_BODY)} onChange={() => toggle(additionalUnits, PATROL_BODY, setAdditionalUnits)} />
        </fieldset>

        <fieldset className="mt-4">
          <legend className="text-sm font-medium">כישורים והסמכות</legend>
          <div className="mt-2 grid gap-1 sm:grid-cols-2">
            {QUALIFICATIONS.map((item) => (
              <Check key={item} label={item} checked={qualifications.includes(item)} onChange={() => toggle(qualifications, item, setQualifications)} />
            ))}
          </div>
        </fieldset>

        <label className="mt-4 block text-sm">
          כתובת מגורים
          <input
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            placeholder="לדוגמה: הרצל 10, תל אביב"
            value={homeAddress}
            onChange={(event) => setHomeAddress(event.target.value)}
          />
          <span className="mt-1 block text-xs text-slate-500">הכתובת מוצגת לסיירים אחרים בסידור העבודה שלהם</span>
        </label>

        <fieldset className="mt-4">
          <legend className="text-sm font-medium">ניידות מורשות לשיבוץ</legend>
          <div className="mt-2 grid gap-1 sm:grid-cols-2">
            {AUTHORIZED_VEHICLES.map((item) => (
              <Check key={item} label={item} checked={vehicles.includes(item)} onChange={() => toggle(vehicles, item, setVehicles)} />
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">ללא בחירה, הסייר יכול להשתבץ בכל הניידות. השיבוץ האוטומטי יכבד את ההגבלה, ושיבוץ ידני עדיין אפשרי.</p>
        </fieldset>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Field label="ותק (שנים)" value={seniorityYears} onChange={setSeniorityYears} placeholder="—" />
          <Field label="מינימום משמרות" value={minShifts} onChange={setMinShifts} />
          <Field label="מינימום משמרות סוף שבוע" value={minWeekendShifts} onChange={setMinWeekendShifts} />
          <Field label="יעד משמרות" value={targetShifts} onChange={setTargetShifts} />
          <Field label="מקסימום משמרות" value={maxShifts} onChange={setMaxShifts} />
          <Field label="מקסימום שעות" value={maxHours} onChange={setMaxHours} />
        </div>
        <p className="mt-2 text-xs text-slate-500">דרישה מינימלית לסימון זמינות בשישי/שבת בהגשה. לא חל כשמנהל מגיש בשם העובד</p>

        <fieldset className="mt-4">
          <legend className="text-sm font-medium">אילוצים קבועים — ימים שאינו יכול לעבוד</legend>
          <div className="mt-2 flex flex-wrap gap-3">
            {WEEKDAY_LABELS.map((label, day) => (
              <Check
                key={label}
                label={label}
                checked={blockedWeekdays.includes(day)}
                onChange={() =>
                  setBlockedWeekdays((current) =>
                    current.includes(day) ? current.filter((item) => item !== day) : [...current, day],
                  )
                }
              />
            ))}
          </div>
        </fieldset>

        <div className="mt-4 space-y-2">
          <Check label="יכול לעבוד לילות" checked={canWorkNights} onChange={setCanWorkNights} />
          <Check label="יכול לעבוד סופי שבוע" checked={canWorkWeekends} onChange={setCanWorkWeekends} />
          <Check label="שומר שבת (ללא שיבוץ משכניסת שבת עד צאתה)" checked={sabbathObserver} onChange={setSabbathObserver} />
          <Check label="עובד פעיל" checked={active} onChange={setActive} />
          <Check label="פטור מחוקי עבודה — שיבוץ ללא מגבלות (מנוחה, חפיפה, מכסות שבועיות, כמה משמרות ביום)" checked={laborLawExempt} onChange={setLaborLawExempt} />
        </div>

        <label className="mt-4 block text-sm">
          הערות מנהל
          <textarea className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" rows={3} value={managerNotes} onChange={(event) => setManagerNotes(event.target.value)} />
        </label>

        {missing.length > 0 && (
          <p className="mt-3 text-sm text-amber-800">חסרים שדות חיוניים: שם מלא, טלפון, תאריך תחילת עבודה</p>
        )}
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        <button disabled={busy} className="mt-4 rounded-lg bg-[#0b1f3a] px-4 py-2 text-white">שמור</button>
      </form>
    </div>
  );
}

function yearRange(from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, index) => String(from + index));
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block text-sm">
      {label}
      <input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function DateFields({
  label,
  value,
  onChange,
  years,
}: {
  label: string;
  value: DateParts;
  onChange: (value: DateParts) => void;
  years: string[];
}) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm">{label}</legend>
      <div className="mt-1 grid grid-cols-3 gap-2">
        <select aria-label={`${label} יום`} className="rounded-lg border border-slate-200 px-3 py-2" value={value.day} onChange={(event) => onChange({ ...value, day: event.target.value })}>
          <option value="">יום</option>
          {Array.from({ length: 31 }, (_, index) => String(index + 1)).map((day) => <option key={day} value={day}>{day}</option>)}
        </select>
        <select aria-label={`${label} חודש`} className="rounded-lg border border-slate-200 px-3 py-2" value={value.month} onChange={(event) => onChange({ ...value, month: event.target.value })}>
          <option value="">חודש</option>
          {MONTH_LABELS.map((month, index) => <option key={month} value={String(index + 1)}>{month}</option>)}
        </select>
        <select aria-label={`${label} שנה`} className="rounded-lg border border-slate-200 px-3 py-2" value={value.year} onChange={(event) => onChange({ ...value, year: event.target.value })}>
          <option value="">שנה</option>
          {years.map((year) => <option key={year} value={year}>{year}</option>)}
        </select>
      </div>
    </fieldset>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}
