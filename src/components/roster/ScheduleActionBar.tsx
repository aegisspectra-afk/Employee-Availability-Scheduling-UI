"use client";

const disabledBtn =
  "inline-flex min-h-8 items-center rounded-md px-1.5 py-1 text-[11px] font-medium text-slate-400";

const activeBtn =
  "inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50";

type ScheduleActionBarProps = {
  shortageCount: number;
  shortageOnly: boolean;
  published: boolean;
  onShowShortages: () => void;
  onToggleShortageOnly: () => void;
  onOpenLog: () => void;
  onPublish: () => void;
  onReset: () => void;
};

export function ScheduleActionBar({
  shortageCount,
  shortageOnly,
  published,
  onShowShortages,
  onToggleShortageOnly,
  onOpenLog,
  onPublish,
  onReset,
}: ScheduleActionBarProps) {
  return (
    <div
      aria-label="פעולות סידור"
      className="flex w-full min-w-0 flex-wrap items-center gap-1.5"
    >
      <button type="button" onClick={onShowShortages} className={activeBtn}>
        <span>חוסרים</span>
        <span className="tabular-nums text-orange-700">{shortageCount}</span>
      </button>
      <button
        type="button"
        onClick={onToggleShortageOnly}
        aria-pressed={shortageOnly}
        className={[
          activeBtn,
          shortageOnly ? "border-orange-300 bg-orange-50 text-orange-900" : "",
        ].join(" ")}
      >
        חוסרים בלבד
      </button>
      <button type="button" onClick={onOpenLog} className={activeBtn}>
        יומן שיבוץ
      </button>
      <button type="button" onClick={onPublish} className={activeBtn}>
        {published ? "בטל פרסום" : "פרסום"}
      </button>
      <span className="text-xs font-semibold text-slate-600">
        {published ? "פורסם מקומית" : "לא פורסם"}
      </span>
      <button type="button" onClick={onReset} className={activeBtn}>
        איפוס סידור
      </button>
      <button
        type="button"
        disabled
        className={disabledBtn}
        title="ייצוא לגיליון אינו זמין"
      >
        ייצוא לגיליון
      </button>
    </div>
  );
}
