"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

type Employee = {
  id: string;
  fullName: string;
  employeeNumber: string | null;
  personalPhone: string | null;
  operationalPhone: string | null;
  homeUnitId: string | null;
  employmentStatus: string | null;
};

export default function Page() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selected, setSelected] = useState<Employee | null>(null);

  async function load() {
    const data = await api<{ employees: Employee[] }>("/api/v1/employees");
    setEmployees(data.employees);
  }

  useEffect(() => {
    load().catch(() => setEmployees([]));
  }, []);

  return (
    <PageFrame title="עובדים">
      <p className="mb-3 text-sm text-slate-500">הכרטיסים מתחילים משם בלבד. שאר השדות ממולאים ידנית. תעודת זהות מלאה אינה מוצגת.</p>
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="rounded-2xl border bg-white">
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
            }}
          >
            <h2 className="text-lg font-semibold">{selected.fullName}</h2>
            {[
              ["employeeNumber", "מספר עובד"],
              ["personalPhone", "טלפון אישי"],
              ["operationalPhone", "טלפון מבצעי"],
              ["homeUnitId", "יחידה"],
              ["employmentStatus", "סטטוס העסקה"],
            ].map(([key, label]) => (
              <label key={key} className="mt-3 block text-sm">
                {label}
                <input
                  className="mt-1 w-full rounded border px-3 py-2"
                  value={(selected[key as keyof Employee] as string | null) ?? ""}
                  onChange={(e) => setSelected({ ...selected, [key]: e.target.value })}
                />
              </label>
            ))}
            <button className="mt-4 rounded bg-slate-900 px-4 py-2 text-white">שמירה</button>
          </form>
        )}
      </div>
    </PageFrame>
  );
}
