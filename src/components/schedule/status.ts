import type { ShiftType } from "@/lib/types";
import type { FitLevel, ReasonSeverity } from "@/lib/scheduling/types";

export const LEVEL_STYLES: Record<
  FitLevel,
  { chip: string; dot: string; row: string; selected: string }
> = {
  green: {
    chip: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-500",
    row: "border-emerald-200 bg-white hover:bg-emerald-50/40",
    selected: "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/30",
  },
  orange: {
    chip: "border-orange-300 bg-orange-50 text-orange-800",
    dot: "bg-orange-500",
    row: "border-orange-200 bg-white hover:bg-orange-50/40",
    selected: "border-orange-500 bg-orange-50/60 ring-2 ring-orange-500/30",
  },
  red: {
    chip: "border-rose-200 bg-rose-50 text-rose-800",
    dot: "bg-rose-500",
    row: "border-rose-200 bg-rose-50/30",
    selected: "border-rose-400 bg-rose-50/60",
  },
  grey: {
    chip: "border-slate-200 bg-slate-100 text-slate-600",
    dot: "bg-slate-300",
    row: "border-slate-200 bg-white hover:bg-slate-50",
    selected: "border-slate-500 bg-slate-50 ring-2 ring-slate-400/30",
  },
};

export const SEVERITY_STYLES: Record<ReasonSeverity, string> = {
  ok: "text-emerald-700",
  neutral: "text-slate-500",
  warning: "text-orange-700",
  blocker: "text-rose-700",
};

export const SHIFT_THEME: Record<
  ShiftType,
  { header: string; text: string; sub: string }
> = {
  morning: {
    header: "border-amber-200 bg-amber-50",
    text: "text-amber-900",
    sub: "text-amber-700/80",
  },
  afternoon: {
    header: "border-sky-200 bg-sky-50",
    text: "text-sky-900",
    sub: "text-sky-700/80",
  },
  night: {
    header: "border-indigo-200 bg-indigo-50",
    text: "text-indigo-900",
    sub: "text-indigo-700/80",
  },
};
