"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { api } from "@/components/workforce/api";
import { AddPersonnelDialog } from "@/components/personnel/AddPersonnelDialog";
import { EMPLOYMENT_LABELS } from "@/components/personnel/labels";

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

const CONTROL =
  "h-10 w-full rounded-[8px] border border-[#E5EAF0] bg-white px-3 text-sm text-[#0D203B] outline-none focus:border-[#1769AA]";

function shown(value: string | null | undefined) {
  return value && value.trim() ? value : "לא הוגדר";
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  if (parts.length === 1) return parts[0].slice(0, 1);
  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`;
}

export default function Page() {
  const [data, setData] = useState<Directory | null>(null);
  const [query, setQuery] = useState("");
  const [employment, setEmployment] = useState("");
  const [role, setRole] = useState("");
  const [unitId, setUnitId] = useState("");
  const [sort, setSort] = useState<"name" | "start" | "status">("name");
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const router = useRouter();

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
    <main className="min-h-dvh bg-[#F5F7FA]">
      <div className="mx-auto w-full max-w-7xl px-4 py-5">
        <section className="rounded-[8px] bg-[#0D203B] px-4 py-4 text-white">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-wide">PERSONNEL</h1>
              <p className="mt-1 text-xs tracking-[0.14em] text-sky-100">WORKFORCE MANAGEMENT</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-[7.5rem] rounded-[8px] border border-white/10 bg-white/5 px-3 py-2">
                <p className="text-[10px] tracking-[0.16em] text-sky-100">REGISTERED</p>
                <p className="text-lg font-semibold leading-none">{data ? data.summary.registered : "—"}</p>
              </div>
              <button
                type="button"
                className="h-10 rounded-[8px] bg-[#1769AA] px-4 text-sm font-semibold text-white hover:bg-[#145c94]"
                onClick={() => setAdding(true)}
              >
                ADD PERSONNEL
              </button>
            </div>
          </div>
        </section>

        {adding && (
          <AddPersonnelDialog
            onClose={() => setAdding(false)}
            onSaved={(id) => {
              setAdding(false);
              router.push(`/employees/${id}`);
            }}
          />
        )}

        <div className="mt-4 rounded-[8px] border border-[#E5EAF0] bg-white p-3">
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-5">
            <input
              className={`${CONTROL} xl:col-span-1`}
              placeholder="חיפוש עובד"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <select className={CONTROL} value={employment} onChange={(event) => setEmployment(event.target.value)} aria-label="סטטוס העסקה">
              <option value="">סטטוס העסקה</option>
              {Object.entries(EMPLOYMENT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <select className={CONTROL} value={role} onChange={(event) => setRole(event.target.value)} aria-label="תפקיד">
              <option value="">תפקיד</option>
              {roles.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <select className={CONTROL} value={unitId} onChange={(event) => setUnitId(event.target.value)} aria-label="אזור">
              <option value="">אזור</option>
              {data?.units.map((unit) => (
                <option key={unit.id} value={unit.id}>{unit.nameHe}</option>
              ))}
            </select>
            <select className={CONTROL} value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="מיון">
              <option value="name">מיון לפי שם</option>
              <option value="start">מיון לפי תאריך הצטרפות</option>
              <option value="status">מיון לפי סטטוס</option>
            </select>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
            <p>{rows.length} רשומות</p>
            <label className="flex h-10 items-center gap-2">
              <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />
              הצגת ארכיון
            </label>
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        {rows.length === 0 && (
          <p className="mt-3 rounded-[8px] border border-[#E5EAF0] bg-white px-4 py-6 text-center text-sm text-slate-500">
            אין רשומות להצגה
          </p>
        )}

        <ul className="mt-3 space-y-2">
          {rows.map((employee) => {
            const selected = selectedId === employee.id;
            const status = employee.employmentStatus ? EMPLOYMENT_LABELS[employee.employmentStatus] ?? "לא הוגדר" : "לא הוגדר";
            return (
              <li key={employee.id}>
                <Link
                  href={`/employees/${employee.id}`}
                  onClick={() => setSelectedId(employee.id)}
                  className={[
                    "flex items-center gap-3 rounded-[8px] border bg-white px-3 py-3 transition-colors",
                    selected ? "border-[#1769AA] bg-[#f3f8fc]" : "border-[#E5EAF0] hover:border-[#1769AA]/40 hover:bg-[#f8fbfe]",
                  ].join(" ")}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[#0D203B] text-sm font-semibold text-white">
                    {initials(employee.fullName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-[#0D203B]">{employee.fullName}</p>
                      <span className="rounded-[8px] border border-[#E5EAF0] bg-[#F5F7FA] px-2 py-0.5 text-[11px] text-slate-600">
                        {status}
                      </span>
                      {employee.archived && (
                        <span className="rounded-[8px] border border-[#E5EAF0] px-2 py-0.5 text-[11px] text-slate-500">בארכיון</span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {employee.personnelCode}
                      {" · "}
                      {shown(employee.roleTitle)}
                      {" · "}
                      {shown(employee.unitName)}
                    </p>
                  </div>
                  <ChevronLeft className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
