type ClockRangeProps = {
  startTime: string;
  endTime: string;
  className?: string;
};

/** Clock ranges stay left-to-right so the start hour is read before the end hour. */
export function ClockRange({ startTime, endTime, className }: ClockRangeProps) {
  return (
    <span
      dir="ltr"
      className={["inline-flex items-baseline gap-0.5 tabular-nums", className]
        .filter(Boolean)
        .join(" ")}
    >
      <span>{startTime}</span>
      <span aria-hidden="true">–</span>
      <span>{endTime}</span>
    </span>
  );
}
