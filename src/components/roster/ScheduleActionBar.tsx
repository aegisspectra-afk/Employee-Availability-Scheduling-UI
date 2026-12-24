"use client";

const disabledBtn =
  "inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-400";

const activeBtn =
  "inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50";

type ScheduleActionBarProps = {
  shortageCount: number;
  onShowShortages: () => void;
  onReset: () => void;
};

function DisabledAction({
  label,
  reason,
}: {
  label: string;
  reason: string;
}) {
  return (
    <button type="button" disabled className={disabledBtn} title={reason}>
      <span>{label}</span>
      <span className="font-medium">{reason}</span>
    </button>
  );
}

export function ScheduleActionBar({
  shortageCount,
  onShowShortages,
  onReset,
}: ScheduleActionBarProps) {
  return (
    <div
      aria-label="פעולות סידור"
      className="flex w-full min-w-0 flex-wrap items-center gap-1.5"
    >
      <DisabledAction label="פתוח להגשות" reason="לא זמין" />
      <button type="button" onClick={onShowShortages} className={activeBtn}>
        <span>חוסרים</span>
        <span className="tabular-nums text-orange-700">{shortageCount}</span>
      </button>
      <DisabledAction label="ייצוא לאקסל" reason="לא זמין" />
      <DisabledAction label="לוג שינויים" reason="לא זמין" />
      <DisabledAction label="תזכורת בוואטסאפ" reason="לא זמין" />
      <DisabledAction label="נעילת הגשות" reason="לא זמין" />
      <DisabledAction label="שיבוץ אוטומטי" reason="בפיתוח" />
      <DisabledAction label="פרסום סידור" reason="לא זמין" />
      <button type="button" onClick={onReset} className={activeBtn}>
        איפוס סידור
      </button>
    </div>
  );
}
