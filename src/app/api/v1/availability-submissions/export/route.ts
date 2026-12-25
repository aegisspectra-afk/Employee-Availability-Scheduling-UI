import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { canManageAvailability, submissionSummary } from "@/lib/workforce/availability-submissions";
import { updateState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  if (!canManageAvailability(user)) {
    return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
  }
  const now = new Date();
  const state = updateState((draft) => {
    submissionSummary(draft, user, now);
  });
  const summary = submissionSummary(state, user, now);
  const lines = ["שם,מספר עובד,סטטוס,סוג הגשה,מועד הגשה,משמרות שסומנו"];
  for (const row of summary.rows) {
    lines.push(
      [row.fullName, row.personnelCode, row.status, row.submissionType ?? "", row.submittedAt ?? "", String(row.answered)]
        .map((value) => `"${value.replaceAll('"', '""')}"`)
        .join(","),
    );
  }
  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="availability-${summary.cycle.weekStart}.csv"`,
    },
  });
}
