"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/components/workforce/api";
import { EMPLOYMENT_LABELS, OPERATIONAL_LABELS, displayValue } from "@/components/personnel/labels";

type Employee = {
  id: string;
  personnelCode: string;
  fullName: string;
  employeeNumber: string | null;
  roleTitle: string | null;
  homeUnitId: string | null;
  unitName: string | null;
  employmentStatus: string | null;
  startDate: string | null;
  archived: boolean;
  operationalStatus: string;
};

type Directory = {
  employees: Employee[];
  units: Array<{ id: string; nameHe: string }>;
  summary: { registered: number; available: number | null; onDuty: number };
};

export default function Page() {
  const [data, setData] = useState<Directory | null>(null);
  const [query, setQuery] = useState("");
  const [employment, setEmployment] = useState("");
  const [operational, setOperational] = useState("");
  const [role, setRole] = useState("");
  const [unitId, setUnitId] = useState("");
  const [sort, setSort] = useState<"name" | "start" | "status">("name");
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");

  async function load(archived = showArchived) {
    const next = await api<Directory>(`/api/v1/employees${archived ? "?archived=1" : ""}`);
    setData(next);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [showArchived]);

  const roles = useMemo(
    () => [...new Set((data?.employees ?? []).map((employee) => employee.roleTitle).filter(Boolean))] as string[],
    [data],
  );

  const rows = useMemo(() => {
    const list = (data?.employees ?? []).filter((employee) => {
      const haystack = `${employee.fullName} ${employee.employeeNumber ?? ""} ${employee.personnelCode}`.toLowerCase();
      if (query && !haystack.includes(query.trim().toLowerCase())) return false;
      if (employment && (employee.employmentStatus ?? "") !== employment) return false;
      if (operational && employee.operationalStatus !== operational) return false;
      if (role && employee.roleTitle !== role) return false;
      if (unitId && employee.homeUnitId !== unitId) return false;
      if (!showArchived && employee.archived) return false;
      return true;
    });
    return list.slice().sort((a, b) => {
      if (sort === "start") return (a.startDate ?? "").localeCompare(b.startDate ?? "") || a.fullName.localeCompare(b.fullName, "he");
      if (sort === "status") return (a.employmentStatus ?? "").localeCompare(b.employmentStatus ?? "") || a.fullName.localeCompare(b.fullName, "he");
      return a.fullName.localeCompare(b.fullName, "he");
    });
  }, [data, query, employment, operational, role, unitId, sort, showArchived]);

  async function onAdd(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await api("/api/v1/employees", { method: "POST", body: JSON.stringify({ fullName }) });
      setFullName("");
      setAdding(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ההוספה נכשלה.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6">
      <section className="rounded-lg bg-[#0b1f3a] px-5 py-5 text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.18em] text-sky-200">WORKFORCE MANAGEMENT / G1</p>
            <h1 className="mt-1 text-3xl font-semibold">PERSONNEL</h1>
            <p className="mt-1 text-sm text-sky-100">Workforce Management · PERSONNEL DIRECTORY · V1.0</p>
            <p className="mt-2 text-xs text-emerald-300">SYSTEM ONLINE</p>
          </div>
          <button className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-[#0b1f3a]" onClick={() => setAdding((value) => !value)}>
            ADD PERSONNEL
          </button>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Metric label="REGISTERED" value={data ? String(data.summary.registered) : "—"} />
          <Metric label="AVAILABLE" value={data?.summary.available == null ? "—" : String(data.summary.available)} />
          <Metric label="ON DUTY" value={data ? String(data.summary.onDuty) : "—"} />
        </div>
      </section>

      {adding && (
        <form onSubmit={onAdd} className="mt-4 flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-4">
          <input
            className="min-w-64 flex-1 rounded-lg border border-slate-200 px-3 py-2"
            placeholder="שם מלא בלבד"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />
          <button className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-white">שמירה</button>
          <p className="w-full text-sm text-slate-500">נוצר כרטיס עם שם בלבד. שאר השדות נשארים ריקים עד מילוי ידני.</p>
        </form>
      )}

      <div className="mt-4 grid gap-2 md:grid-cols-3 xl:grid-cols-6">
        <input className="rounded-lg border border-slate-200 bg-white px-3 py-2" placeholder="חיפוש עובד..." value={query} onChange={(event) => setQuery(event.target.value)} />
        <select className="rounded-lg border border-slate-200 bg-white px-3 py-2" value={employment} onChange={(event) => setEmployment(event.target.value)}>
          <option value="">סטטוס העסקה</option>
          {Object.entries(EMPLOYMENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select className="rounded-lg border border-slate-200 bg-white px-3 py-2" value={operational} onChange={(event) => setOperational(event.target.value)}>
          <option value="">זמינות תפעולית</option>
          {Object.entries(OPERATIONAL_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select className="rounded-lg border border-slate-200 bg-white px-3 py-2" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="">תפקיד</option>
          {roles.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select className="rounded-lg border border-slate-200 bg-white px-3 py-2" value={unitId} onChange={(event) => setUnitId(event.target.value)}>
          <option value="">אזור</option>
          {data?.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.nameHe}</option>)}
        </select>
        <select className="rounded-lg border border-slate-200 bg-white px-3 py-2" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
          <option value="name">מיון לפי שם</option>
          <option value="start">מיון לפי תאריך הצטרפות</option>
          <option value="status">מיון לפי סטטוס</option>
        </select>
      </div>

      <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
        <p>PERSONNEL DIRECTORY · {rows.length} RECORDS</p>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />
          הצגת ארכיון
        </label>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {data?.summary.available == null && (
        <p className="mt-2 text-sm text-slate-500">AVAILABLE יוצג אחרי שסטטוס העסקה יאומת. שדה חסר אינו מסומן כאי־זמינות.</p>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {rows.map((employee) => (
          <Link key={employee.id} href={`/employees/${employee.id}`} className="rounded-lg border border-slate-200 bg-white p-4 hover:border-sky-300">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50 text-sm font-semibold text-[#0b1f3a]">
                {employee.fullName.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold text-[#0b1f3a]">{employee.fullName}</p>
                <p className="text-xs tracking-wide text-slate-500">PERSONNEL ID · {employee.personnelCode}</p>
              </div>
            </div>
            <dl className="mt-3 space-y-1 text-sm">
              <Row label="תפקיד" value={displayValue(employee.roleTitle, "לא הוגדר")} />
              <Row label="אזור" value={displayValue(employee.unitName, "לא הוגדר")} />
              <Row label="העסקה" value={employee.employmentStatus ? EMPLOYMENT_LABELS[employee.employmentStatus] ?? "לא הוגדר" : "לא הוגדר"} />
              <Row label="תפעול" value={OPERATIONAL_LABELS[employee.operationalStatus] ?? "UNKNOWN · לא ידוע"} />
            </dl>
            {employee.archived && <p className="mt-2 text-xs text-slate-500">בארכיון</p>}
          </Link>
        ))}
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/10 px-4 py-3">
      <p className="text-xs tracking-wide text-sky-100">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-left text-slate-800">{value}</dd>
    </div>
  );
}
