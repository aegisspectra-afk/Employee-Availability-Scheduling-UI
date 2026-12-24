"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";
import { useSession } from "@/hooks/useSession";

type Dashboard = {
  activeEmployees: number;
  namedEmployees: number;
  units: number;
  shifts: number;
  assignments: number;
  shortages: number;
  pendingLeave: number;
  pendingSwaps: number;
  publishedVersions: number;
};

export default function Home() {
  const { user, loading } = useSession();
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);

  useEffect(() => {
    if (!user) return;
    if (user.portal === "employee") router.replace("/my-home");
    if (user.portal === "control_room") router.replace("/control-room");
  }, [user, router]);

  useEffect(() => {
    if (user?.portal !== "management") return;
    api<Dashboard>("/api/v1/dashboard").then(setData).catch(() => setData(null));
  }, [user]);

  if (loading) return <PageFrame title="דשבורד">טוען...</PageFrame>;
  const cards = data
    ? [
        ["עובדים ברשימה", data.namedEmployees],
        ["עובדים פעילים", data.activeEmployees],
        ["יחידות", data.units],
        ["משמרות", data.shifts],
        ["שיבוצים", data.assignments],
        ["חוסרים", data.shortages],
        ["חופשות ממתינות", data.pendingLeave],
        ["החלפות פתוחות", data.pendingSwaps],
      ]
    : [];

  return (
    <PageFrame title="דשבורד">
      {!data && <p className="text-sm text-slate-500">אין עדיין נתוני סידור. צרו שבוע במסך הסידור הכללי.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
    </PageFrame>
  );
}
