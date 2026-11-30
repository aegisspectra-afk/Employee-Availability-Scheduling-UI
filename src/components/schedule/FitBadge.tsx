import type { FitLevel } from "@/lib/scheduling/types";
import { FIT_LEVEL_LABELS } from "@/lib/scheduling/constants";
import { LEVEL_STYLES } from "./status";

export function FitBadge({ level }: { level: FitLevel }) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-semibold",
        LEVEL_STYLES[level].chip,
      ].join(" ")}
    >
      <span
        aria-hidden
        className={["h-1.5 w-1.5 rounded-full", LEVEL_STYLES[level].dot].join(" ")}
      />
      {FIT_LEVEL_LABELS[level]}
    </span>
  );
}
