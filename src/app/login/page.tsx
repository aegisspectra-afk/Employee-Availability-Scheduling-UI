"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [organizationCode, setOrganizationCode] = useState("45");
  const [nationalId, setNationalId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationCode, nationalId, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message ?? "פרטי ההתחברות שגויים.");
      router.push(data.redirectTo ?? "/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "פרטי ההתחברות שגויים.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">כניסה ל־G1 Workforce</h1>
        <p className="mt-2 text-sm text-slate-500">קוד ארגון, תעודת זהות וסיסמה.</p>
        <label className="mt-4 block text-sm">
          קוד ארגון
          <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" value={organizationCode} onChange={(e) => setOrganizationCode(e.target.value)} />
        </label>
        <label className="mt-3 block text-sm">
          תעודת זהות
          <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" value={nationalId} onChange={(e) => setNationalId(e.target.value)} inputMode="numeric" />
        </label>
        <label className="mt-3 block text-sm">
          סיסמה
          <input type="password" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="mt-5 w-full rounded-lg bg-slate-900 py-2.5 text-white">
          כניסה
        </button>
        <p className="mt-4 text-xs leading-5 text-slate-500">
          סביבת פיתוח: קוד 45, סיסמה DemoG1-Access1. ת״ז לדוגמה: סמנכ״ל 100000009, סייר 100000041, מוקד 100000058.
        </p>
      </form>
    </main>
  );
}
