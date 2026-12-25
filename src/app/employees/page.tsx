"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/components/workforce/api";
import { AddPersonnelDialog } from "@/components/personnel/AddPersonnelDialog";
import { EMPLOYMENT_LABELS, displayValue } from "@/components/personnel/labels";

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
  const [role, setRole] = useState("");
  const [unitId, setUnitId] = useState("");
  const [sort, setSort] = useState<"name" | "start" | "status">("name");
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState(false);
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
  }, [data, query, employment, role, unitId, sort, showArchived]);

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6">
      <section className="rounded-lg bg-[#0b1f3a] px-4 py-3 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-[0.16em] text-sky-200">WORKFORCE MANAGEMENT / G1</p>
            <h1 className="text-lg font-semibold">PERSONNEL</h1>
          </div>
          <button className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-[#0b1f3a]" onClick={() => setAdding(true)}>
            ADD PERSONNEL
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-sky-100">
          <span>REGISTERED {data ? data.summary.registered : "—"}</span>
          <span>AVAILABLE {data?.summary.available == null ? "—" : data.summary.available}</span>
          <span>ON DUTY {data ? data.summary.onDuty : "—"}</span>
        </div>
      </section>

      {adding && (
        <AddPersonnelDialog
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            void load();
          }}
        />
      )}

      <div className="mt-4 grid gap-2 md:grid-cols-3 xl:grid-cols-5">
        <input className="rounded-lg border border-slate-200 bg-white px-3 py-2" placeholder="חיפוש עובד..." value={query} onChange={(event) => setQuery(event.target.value)} />
        <select className="rounded-lg border border-slate-200 bg-white px-3 py-2" value={employment} onChange={(event) => setEmployment(event.target.value)}>
          <option value="">סטטוס העסקה</option>
          {Object.entries(EMPLOYMENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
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
        <p>{rows.length} רשומות</p>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />
          הצגת ארכיון
        </label>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      <ul className="mt-3 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
        {rows.map((employee) => (
          <li key={employee.id}>
            <Link href={`/employees/${employee.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50">
              <span className="font-medium text-[#0b1f3a]">{employee.fullName}</span>
              <span className="text-xs text-slate-500">
                {displayValue(employee.roleTitle, "לא הוגדר")}
                {" · "}
                {employee.employmentStatus ? EMPLOYMENT_LABELS[employee.employmentStatus] ?? "לא הוגדר" : "לא הוגדר"}
                {employee.archived ? " · בארכיון" : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
