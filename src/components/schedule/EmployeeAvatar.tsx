const PALETTE = [
  "bg-blue-100 text-blue-800",
  "bg-violet-100 text-violet-800",
  "bg-teal-100 text-teal-800",
  "bg-pink-100 text-pink-800",
  "bg-lime-100 text-lime-800",
  "bg-cyan-100 text-cyan-800",
  "bg-fuchsia-100 text-fuchsia-800",
];

function hash(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("");
}

type EmployeeAvatarProps = {
  id: string;
  name: string;
  size?: "sm" | "md";
};

export function EmployeeAvatar({ id, name, size = "md" }: EmployeeAvatarProps) {
  return (
    <span
      aria-hidden
      className={[
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold",
        size === "sm" ? "h-6 w-6 text-[10px]" : "h-8 w-8 text-xs",
        PALETTE[hash(id) % PALETTE.length],
      ].join(" ")}
    >
      {initialsOf(name)}
    </span>
  );
}
