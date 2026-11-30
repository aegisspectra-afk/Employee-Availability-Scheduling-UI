import { AlertTriangle, Ban, Check, Minus } from "lucide-react";
import type { FitReason, ReasonSeverity } from "@/lib/scheduling/types";
import { SEVERITY_STYLES } from "./status";

const ICONS: Record<ReasonSeverity, typeof Check> = {
  ok: Check,
  neutral: Minus,
  warning: AlertTriangle,
  blocker: Ban,
};

const ORDER: Record<ReasonSeverity, number> = {
  blocker: 0,
  warning: 1,
  neutral: 2,
  ok: 3,
};

/** Full explanation of a fit result — problems first, passed checks after. */
export function ReasonList({ reasons }: { reasons: FitReason[] }) {
  const sorted = [...reasons].sort(
    (a, b) => ORDER[a.severity] - ORDER[b.severity],
  );

  return (
    <ul className="space-y-1.5">
      {sorted.map((reason, index) => {
        const Icon = ICONS[reason.severity];
        return (
          <li
            key={`${reason.code}-${index}`}
            className={[
              "flex items-start gap-2 text-xs leading-relaxed",
              SEVERITY_STYLES[reason.severity],
            ].join(" ")}
          >
            <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{reason.text}</span>
          </li>
        );
      })}
    </ul>
  );
}
