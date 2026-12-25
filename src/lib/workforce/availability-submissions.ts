import { randomUUID } from "node:crypto";
import { canAccessUnit, isManagementRole } from "./rbac";
import {
  AVAILABILITY_CELL_COUNT,
  answeredCount,
  currentSubmissionWindow,
  cycleDates,
  emptyCells,
  isComplete,
  jerusalemLocalToUtc,
  jerusalemYmd,
  type AvailabilityCell,
} from "./availability-cycle";
import { audit, notify, notifyEmployee } from "./store";
import type {
  AvailabilityAuditRecord,
  AvailabilitySubmissionRecord,
  EmployeeRecord,
  SessionUser,
  WorkforceState,
} from "./types";

export class AvailabilityError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function canManageAvailability(user: SessionUser): boolean {
  return isManagementRole(user.role);
}

export function scopedAvailabilityEmployees(user: SessionUser, employees: EmployeeRecord[]): EmployeeRecord[] {
  return employees.filter((employee) => {
    if (employee.archived) return false;
    if (user.role !== "patrol_manager") return true;
    if (!employee.homeUnitId) return true;
    return canAccessUnit(user, employee.organizationId, employee.homeUnitId);
  });
}

function employeeInScope(user: SessionUser, employee: EmployeeRecord): boolean {
  return scopedAvailabilityEmployees(user, [employee]).length === 1;
}

function rememberAudit(
  state: WorkforceState,
  availabilityId: string,
  actorId: string,
  action: string,
  oldValue: unknown,
  newValue: unknown,
) {
  const entry: AvailabilityAuditRecord = {
    id: randomUUID(),
    organizationId: "45",
    availabilityId,
    actorId,
    action,
    oldValue: oldValue == null ? null : JSON.stringify(oldValue),
    newValue: newValue == null ? null : JSON.stringify(newValue),
    createdAt: new Date().toISOString(),
  };
  state.availabilityAudit.unshift(entry);
  audit(state, actorId, action, availabilityId);
}

function normalizeCells(weekStart: string, cells: AvailabilityCell[] | undefined): AvailabilityCell[] {
  const expected = emptyCells(weekStart);
  if (!cells) return expected;
  const byKey = new Map(cells.map((cell) => [`${cell.workDate}|${cell.shiftType}`, cell.status]));
  return expected.map((cell) => {
    const status = byKey.get(`${cell.workDate}|${cell.shiftType}`);
    if (status === "available" || status === "unavailable" || status === "unset") {
      return { ...cell, status };
    }
    return cell;
  });
}

export function ensureCycle(state: WorkforceState, now: Date) {
  const window = currentSubmissionWindow(now);
  let cycle = state.availabilityCycles.find((item) => item.organizationId === "45" && item.weekStart === window.weekStart);
  if (!cycle) {
    cycle = {
      id: randomUUID(),
      organizationId: "45",
      weekStart: window.weekStart,
      weekEnd: window.weekEnd,
      deadlineAt: window.deadlineAt,
      opensAt: window.opensAt,
      timezone: "Asia/Jerusalem",
      status: window.open ? "open" : "locked",
      createdAt: now.toISOString(),
    };
    state.availabilityCycles.push(cycle);
    notifyManagers(state, "מחזור זמינות נפתח", `נפתחה הגשת זמינות לשבוע ${cycle.weekStart} עד ${cycle.weekEnd}.`);
    markReminder(state, `${cycle.id}:opened`);
  } else {
    cycle.status = window.open && now.getTime() < Date.parse(cycle.deadlineAt) ? "open" : "locked";
  }
  sendDueReminders(state, cycle, now);
  return { cycle, window };
}

function markReminder(state: WorkforceState, key: string): boolean {
  if (state.availabilityReminderKeys.includes(key)) return false;
  state.availabilityReminderKeys.push(key);
  return true;
}

function notifyManagers(state: WorkforceState, title: string, body: string) {
  for (const account of state.accounts) {
    if (isManagementRole(account.role)) notify(state, account.userId, title, body);
  }
}

function sendDueReminders(state: WorkforceState, cycle: WorkforceState["availabilityCycles"][number], now: Date) {
  if (now.getTime() >= Date.parse(cycle.deadlineAt)) return;
  const today = jerusalemYmd(now);
  const sunday = cycleDates(cycle.weekStart)[0];
  const submissionSunday = addDaysSafe(sunday, -7);
  const reminders: Array<{ key: string; due: boolean; title: string; body: string }> = [
    {
      key: `${cycle.id}:sunday`,
      due: today >= submissionSunday && today < addDaysSafe(submissionSunday, 2),
      title: "תזכורת זמינות",
      body: "יש להגיש זמינות לשבוע הבא עד יום רביעי בשעה 10:00.",
    },
    {
      key: `${cycle.id}:tuesday`,
      due: today >= addDaysSafe(submissionSunday, 2) && today < addDaysSafe(submissionSunday, 3),
      title: "תזכורת זמינות",
      body: "נותר זמן להגשת הזמינות לשבוע הבא. המועד האחרון הוא מחר ב־10:00.",
    },
    {
      key: `${cycle.id}:wednesday`,
      due: now.getTime() >= jerusalemLocalToUtc(addDaysSafe(submissionSunday, 3), 8, 0).getTime(),
      title: "תזכורת אחרונה לזמינות",
      body: "המועד האחרון להגשת הזמינות הוא היום בשעה 10:00.",
    },
  ];
  const submitted = new Set(
    state.availabilitySubmissions
      .filter((item) => item.cycleId === cycle.id && item.status === "submitted")
      .map((item) => item.employeeId),
  );
  for (const reminder of reminders) {
    if (!reminder.due || !markReminder(state, reminder.key)) continue;
    for (const employee of state.employees) {
      if (employee.archived || submitted.has(employee.id)) continue;
      notifyEmployee(state, employee.id, reminder.title, reminder.body);
    }
  }
}

function addDaysSafe(ymd: string, days: number): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function submissionFor(state: WorkforceState, cycleId: string, employeeId: string) {
  return state.availabilitySubmissions.find((item) => item.cycleId === cycleId && item.employeeId === employeeId) ?? null;
}

function assertCells(weekStart: string, cells: AvailabilityCell[]) {
  const normalized = normalizeCells(weekStart, cells);
  const dates = new Set(cycleDates(weekStart));
  if (normalized.some((cell) => !dates.has(cell.workDate))) {
    throw new AvailabilityError("התאריכים אינם שייכים לשבוע ההגשה.");
  }
  return normalized;
}

export function saveDraft(
  state: WorkforceState,
  user: SessionUser,
  employeeId: string,
  cells: AvailabilityCell[],
  now: Date,
) {
  const employee = state.employees.find((item) => item.id === employeeId);
  if (!employee || employee.archived) throw new AvailabilityError("העובד לא נמצא.", 404);
  const manager = canManageAvailability(user);
  if (!manager && user.employeeId !== employeeId) throw new AvailabilityError("אין הרשאה.", 403);
  if (manager && !employeeInScope(user, employee)) throw new AvailabilityError("אין הרשאה.", 403);
  const { cycle, window } = ensureCycle(state, now);
  if (!manager && !window.employeeEditable) {
    throw new AvailabilityError("המועד להגשת הזמינות עבר. לא ניתן לשמור שינוי.", 409);
  }
  const normalized = assertCells(cycle.weekStart, cells);
  const existing = submissionFor(state, cycle.id, employeeId);
  const stamp = now.toISOString();
  if (!existing) {
    const created: AvailabilitySubmissionRecord = {
      id: randomUUID(),
      organizationId: "45",
      cycleId: cycle.id,
      employeeId,
      submittedBy: null,
      submissionType: null,
      status: "draft",
      submittedAt: null,
      createdAt: stamp,
      updatedAt: stamp,
      cells: normalized,
    };
    state.availabilitySubmissions.push(created);
    rememberAudit(state, created.id, user.userId, "availability_draft", null, normalized);
    return created;
  }
  if (existing.status === "submitted" && !manager && !window.employeeEditable) {
    throw new AvailabilityError("המועד להגשת הזמינות עבר. לא ניתן לשמור שינוי.", 409);
  }
  const previous = existing.cells;
  existing.cells = normalized;
  existing.updatedAt = stamp;
  if (existing.status !== "submitted") existing.status = "draft";
  rememberAudit(state, existing.id, user.userId, manager ? "availability_manager_edit" : "availability_draft", previous, normalized);
  return existing;
}

export function submitAvailability(
  state: WorkforceState,
  user: SessionUser,
  employeeId: string,
  cells: AvailabilityCell[],
  now: Date,
) {
  const employee = state.employees.find((item) => item.id === employeeId);
  if (!employee || employee.archived) throw new AvailabilityError("העובד לא נמצא.", 404);
  const manager = canManageAvailability(user);
  const onBehalf = manager && user.employeeId !== employeeId;
  if (!manager && user.employeeId !== employeeId) throw new AvailabilityError("אין הרשאה להגיש בשם עובד אחר.", 403);
  if (manager && !employeeInScope(user, employee)) throw new AvailabilityError("אין הרשאה.", 403);
  if (onBehalf && !manager) throw new AvailabilityError("אין הרשאה.", 403);
  const { cycle, window } = ensureCycle(state, now);
  if (!manager && !window.employeeEditable) {
    throw new AvailabilityError("המועד להגשת הזמינות עבר. ההגשה לא נשמרה.", 409);
  }
  const normalized = assertCells(cycle.weekStart, cells);
  if (!isComplete(normalized)) {
    throw new AvailabilityError("יש לסמן את כל 21 המשמרות לפני ההגשה.");
  }
  const existing = submissionFor(state, cycle.id, employeeId);
  const stamp = now.toISOString();
  const previousStatus = existing?.status ?? null;
  const submissionType = onBehalf
    ? previousStatus === "submitted"
      ? "manager_modified"
      : "manager_submitted"
    : "self_submitted";
  const record =
    existing ??
    ({
      id: randomUUID(),
      organizationId: "45",
      cycleId: cycle.id,
      employeeId,
      submittedBy: null,
      submissionType: null,
      status: "draft",
      submittedAt: null,
      createdAt: stamp,
      updatedAt: stamp,
      cells: normalized,
    } satisfies AvailabilitySubmissionRecord);
  if (!existing) state.availabilitySubmissions.push(record);
  const previous = existing?.cells ?? null;
  record.cells = normalized;
  record.status = "submitted";
  record.submittedBy = user.userId;
  record.submissionType = submissionType;
  record.submittedAt = stamp;
  record.updatedAt = stamp;
  rememberAudit(
    state,
    record.id,
    user.userId,
    onBehalf ? (submissionType === "manager_modified" ? "availability_manager_edit" : "availability_manager_submit") : "availability_submit",
    previous,
    { employeeId, submittedBy: user.userId, submissionType, cells: normalized },
  );
  if (onBehalf) {
    notifyEmployee(state, employeeId, "הזמינות עודכנה על ידי מנהל", `הוגשה או עודכנה זמינות לשבוע ${cycle.weekStart}.`);
    notifyManagers(state, "הגשת זמינות", `${employee.fullName}: הוגשה זמינות על ידי מנהל.`);
  } else {
    notifyEmployee(state, employeeId, "הזמינות הוגשה", `ההגשה נשמרה. מזהה ${record.id}.`);
    notifyManagers(state, "הגשת זמינות חדשה", `${employee.fullName} הגיש זמינות לשבוע ${cycle.weekStart}.`);
  }
  return record;
}

export function reopenSubmission(state: WorkforceState, user: SessionUser, employeeId: string, now: Date) {
  if (!canManageAvailability(user)) throw new AvailabilityError("אין הרשאה.", 403);
  const employee = state.employees.find((item) => item.id === employeeId);
  if (!employee || !employeeInScope(user, employee)) throw new AvailabilityError("אין הרשאה.", 403);
  const { cycle } = ensureCycle(state, now);
  const existing = submissionFor(state, cycle.id, employeeId);
  if (!existing || existing.status !== "submitted") throw new AvailabilityError("אין הגשה לפתיחה מחדש.");
  existing.status = "draft";
  existing.updatedAt = now.toISOString();
  rememberAudit(state, existing.id, user.userId, "availability_reopen", "submitted", "draft");
  return existing;
}

export function displayStatus(record: AvailabilitySubmissionRecord | null, locked: boolean): AvailabilitySubmissionRecord["status"] {
  if (record?.status === "submitted") return locked ? "locked" : "submitted";
  if (locked) return "late";
  return "draft";
}

export function submissionSummary(state: WorkforceState, user: SessionUser, now: Date) {
  const { cycle, window } = ensureCycle(state, now);
  const employees = scopedAvailabilityEmployees(user, state.employees);
  const locked = !window.employeeEditable;
  const rows = employees.map((employee) => {
    const record = submissionFor(state, cycle.id, employee.id);
    return {
      employeeId: employee.id,
      fullName: employee.fullName,
      personnelCode: employee.personnelCode,
      status: displayStatus(record, locked),
      submissionType: record?.submissionType ?? null,
      submittedAt: record?.submittedAt ?? null,
      answered: record ? answeredCount(record.cells) : 0,
      submissionId: record?.id ?? null,
    };
  });
  const submitted = rows.filter((row) => row.status === "submitted" || row.status === "locked").length;
  return {
    cycle,
    window,
    serverNow: now.toISOString(),
    expected: rows.length,
    submitted,
    pending: rows.length - submitted,
    completion: rows.length === 0 ? 0 : Math.round((submitted / rows.length) * 100),
    rows,
    cellCount: AVAILABILITY_CELL_COUNT,
  };
}
