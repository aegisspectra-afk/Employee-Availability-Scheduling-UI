"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

export default function Page() {
  const [name, setName] = useState("");
  useEffect(() => {
    api<{ employee: { fullName: string } | null }>("/api/v1/me").then((data) => setName(data.employee?.fullName ?? ""));
  }, []);
  return (
    <PageFrame title="בית">
      <p>שלום {name || "עובד"}.</p>
      <p className="mt-2 text-sm text-slate-500">כאן אפשר לראות משמרות, להגיש זמינות, לבקש חופשה ולדווח נוכחות.</p>
    </PageFrame>
  );
}
