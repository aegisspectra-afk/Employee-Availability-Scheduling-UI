"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function PasswordChangePage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/v1/auth/password/change", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, nextPassword }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data?.error?.message ?? "לא ניתן להחליף סיסמה.");
      return;
    }
    router.push("/");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-2xl border bg-white p-6">
        <h1 className="text-xl font-bold">החלפת סיסמה</h1>
        <input type="password" className="mt-4 w-full rounded border px-3 py-2" placeholder="סיסמה נוכחית" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
        <input type="password" className="mt-3 w-full rounded border px-3 py-2" placeholder="סיסמה חדשה, 12 תווים לפחות" value={nextPassword} onChange={(e) => setNextPassword(e.target.value)} />
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        <button className="mt-4 w-full rounded bg-slate-900 py-2 text-white">שמירה</button>
      </form>
    </main>
  );
}
