export function EmptyPage({ title }: { title: string }) {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-3xl flex-col justify-center px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-3 text-sm text-slate-600">העמוד עדיין ריק. אין נתונים להצגה.</p>
    </main>
  );
}
