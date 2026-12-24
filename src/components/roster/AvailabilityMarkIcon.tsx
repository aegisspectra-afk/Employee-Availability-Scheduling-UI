"use client";

import { Check } from "lucide-react";
import type { AvailabilityMark } from "@/lib/roster/types";

type AvailabilityMarkIconProps = {
  mark: AvailabilityMark;
  compact?: boolean;
};

export function AvailabilityMarkIcon({
  mark,
  compact = false,
}: AvailabilityMarkIconProps) {
  const size = compact ? "h-2.5 w-2.5" : "h-3.5 w-3.5";

  if (mark === "submitted-and-assigned") {
    return (
      <span className="inline-flex items-center text-emerald-600" aria-hidden>
        <Check className={size} />
        <Check className={size} />
      </span>
    );
  }
  if (mark === "submitted-not-assigned") {
    return <Check className={`${size} text-emerald-600`} aria-hidden />;
  }
  if (mark === "assigned-without-submission") {
    return <Check className={`${size} text-slate-400`} aria-hidden />;
  }
  return null;
}

export function availabilityMarkLabel(mark: AvailabilityMark): string {
  if (mark === "submitted-and-assigned") return "הגיש ושובץ";
  if (mark === "submitted-not-assigned") return "הגיש, לא שובץ";
  if (mark === "assigned-without-submission") return "שובץ בלי הגשה";
  return "טרם הוגש";
}
