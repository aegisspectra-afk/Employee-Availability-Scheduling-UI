"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

type Row = { officerName: string; operationalAddress: string | null; operationalPhone: string | null };

export default function Page() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    api<{ rows: Row[] }>("/api/v1/control-room/board").then((data) => setRows(data.rows)).catch(() => setRows([]));
  }, []);
  return (
    <PageFrame title="מוקד מבצעים">
      <p className="mb-3 text-sm text-slate-500">מוצגים רק שם הסייר, כתובת מבצעית וטלפון מבצעי מאושר.</p>
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="border p-2">שם הסייר</th>
            <th className="border p-2">כתובת מבצעית</th>
            <th className="border p-2">טלפון מבצעי</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.officerName}-${index}`}>
              <td className="border p-2">{row.officerName}</td>
              <td className="border p-2">{row.operationalAddress ?? "—"}</td>
              <td className="border p-2">{row.operationalPhone ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </PageFrame>
  );
}
