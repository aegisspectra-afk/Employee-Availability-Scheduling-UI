import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { currentSubmissionWindow, emptyCells, type AvailabilityCell } from "@/lib/workforce/availability-cycle";
import {
  AvailabilityError,
  canManageAvailability,
  displayStatus,
  ensureCycle,
  reopenSubmission,
  saveDraft,
  scopedAvailabilityEmployees,
  submissionSummary,
  submitAvailability,
} from "@/lib/workforce/availability-submissions";
import { getState, updateState } from "@/lib/workforce/store";

function fail(error: unknown) {
  if (error instanceof AvailabilityError) {
    return NextResponse.json({ error: { message: error.message } }, { status: error.status });
  }
  throw error;
}

export async function GET(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const employeeId = new URL(request.url).searchParams.get("employeeId");
  const now = new Date();
  try {
    if (canManageAvailability(user)) {
      const state = updateState((draft) => {
        submissionSummary(draft, user, now);
      });
      const view = submissionSummary(state, user, now);
      if (!employeeId) return NextResponse.json(view);
      const employee = scopedAvailabilityEmployees(user, state.employees).find((item) => item.id === employeeId);
      if (!employee) return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
      const record =
        state.availabilitySubmissions.find((item) => item.cycleId === view.cycle.id && item.employeeId === employeeId) ?? null;
      return NextResponse.json({
        cycle: view.cycle,
        window: view.window,
        serverNow: view.serverNow,
        employee: { id: employee.id, fullName: employee.fullName, personnelCode: employee.personnelCode },
        submission: record,
        cells: record?.cells ?? emptyCells(view.cycle.weekStart),
        status: displayStatus(record, !view.window.employeeEditable),
        history: record ? state.availabilityAudit.filter((item) => item.availabilityId === record.id) : [],
      });
    }
    if (user.portal !== "employee" || !user.employeeId) {
      return NextResponse.json({ error: { message: "אין הרשאה." } }, { status: 403 });
    }
    const state = updateState((draft) => {
      ensureCycle(draft, now);
    });
    const window = currentSubmissionWindow(now);
    const cycle = state.availabilityCycles.find((item) => item.organizationId === "45" && item.weekStart === window.weekStart);
    const record =
      state.availabilitySubmissions.find((item) => item.cycleId === cycle?.id && item.employeeId === user.employeeId) ?? null;
    return NextResponse.json({
      cycle,
      window,
      serverNow: now.toISOString(),
      submission: record,
      cells: record?.cells ?? emptyCells(window.weekStart),
      status: displayStatus(record, !window.employeeEditable),
      history: record ? state.availabilityAudit.filter((item) => item.availabilityId === record.id) : [],
    });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as { employeeId?: string; cells?: AvailabilityCell[] };
  const employeeId = user.portal === "employee" ? user.employeeId : body.employeeId;
  if (!employeeId || !body.cells) return NextResponse.json({ error: { message: "חסרים נתונים." } }, { status: 400 });
  try {
    let savedId = "";
    updateState((state) => {
      savedId = saveDraft(state, user, employeeId, body.cells!, new Date()).id;
    });
    return NextResponse.json({ ok: true, submission: getState().availabilitySubmissions.find((item) => item.id === savedId) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  const body = (await request.json()) as { employeeId?: string; cells?: AvailabilityCell[]; action?: string };
  const employeeId = user.portal === "employee" ? user.employeeId : body.employeeId;
  if (!employeeId) return NextResponse.json({ error: { message: "חסרים נתונים." } }, { status: 400 });
  try {
    let savedId = "";
    updateState((state) => {
      if (body.action === "reopen") {
        savedId = reopenSubmission(state, user, employeeId, new Date()).id;
        return;
      }
      if (!body.cells) throw new AvailabilityError("חסרים נתונים.");
      savedId = submitAvailability(state, user, employeeId, body.cells, new Date()).id;
    });
    return NextResponse.json({ ok: true, submission: getState().availabilitySubmissions.find((item) => item.id === savedId) });
  } catch (error) {
    return fail(error);
  }
}
