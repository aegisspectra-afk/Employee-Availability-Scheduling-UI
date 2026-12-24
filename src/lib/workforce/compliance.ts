import type {
  AssignmentRecord,
  ComplianceFinding,
  EmployeeRecord,
  LeaveRecord,
  ShiftRecord,
  WorkforceState,
} from "./types";
import { durationHours, hoursBetween, leaveOverlapsShift, overlaps, shiftInterval } from "./time";

export function evaluateAssignment(
  state: WorkforceState,
  employee: EmployeeRecord,
  shift: ShiftRecord,
  ignoreAssignmentId?: string,
): ComplianceFinding[] {
  const findings: ComplianceFinding[] = [];
  const employeeAssignments = state.assignments.filter(
    (row) => row.employeeId === employee.id && row.id !== ignoreAssignmentId,
  );
  const assignedShifts = employeeAssignments
    .map((row) => state.shifts.find((item) => item.id === row.shiftId))
    .filter((item): item is ShiftRecord => Boolean(item && !item.cancelled));

  if (shift.cancelled) {
    findings.push({ ruleId: "shift.cancelled", status: "BLOCK", message: "המשמרת מבוטלת." });
  }

  if (employee.employmentStatus && employee.employmentStatus !== "active") {
    findings.push({ ruleId: "employee.inactive", status: "BLOCK", message: "העובד אינו פעיל." });
  }

  if (employee.homeUnitId && employee.homeUnitId !== shift.unitId) {
    findings.push({
      ruleId: "unit.eligibility",
      status: "BLOCK",
      message: "העובד אינו משויך ליחידה זו.",
    });
  }

  for (const other of assignedShifts) {
    if (overlaps(shift, other)) {
      findings.push({ ruleId: "overlap", status: "BLOCK", message: "שיבוץ כפול או חפיפת משמרות." });
      break;
    }
  }

  const current = shiftInterval(shift.startDate, shift.startTime, shift.endTime);
  for (const other of assignedShifts) {
    const prev = shiftInterval(other.startDate, other.startTime, other.endTime);
    const restAfterPrev = hoursBetween(prev.end, current.start);
    const restAfterCurrent = hoursBetween(current.end, prev.start);
    if (restAfterPrev >= 0 && restAfterPrev < state.laborRules.minRestHours) {
      findings.push({
        ruleId: "rest.min",
        status: "BLOCK",
        message: `מנוחה של פחות מ־${state.laborRules.minRestHours} שעות בין משמרות.`,
      });
    }
    if (restAfterCurrent >= 0 && restAfterCurrent < state.laborRules.minRestHours) {
      findings.push({
        ruleId: "rest.min",
        status: "BLOCK",
        message: `מנוחה של פחות מ־${state.laborRules.minRestHours} שעות בין משמרות.`,
      });
    }
  }

  const approvedLeave = state.leave.filter(
    (row) => row.employeeId === employee.id && row.status === "approved",
  );
  for (const leave of approvedLeave) {
    if (leaveOverlapsShift(leave.startsAt, leave.endsAt, shift.startDate, shift.startTime, shift.endTime)) {
      findings.push({ ruleId: "leave.approved", status: "BLOCK", message: "העובד בחופשה מאושרת." });
      break;
    }
  }

  const windows = state.availability.filter((row) => row.employeeId === employee.id);
  if (windows.length > 0) {
    const dayWindows = windows.filter((row) => row.workDate === shift.startDate);
    const covered = dayWindows.some(
      (row) =>
        (row.status === "available" || row.status === "preferred") &&
        row.startTime <= shift.startTime &&
        (row.endTime >= shift.endTime || shift.endTime < shift.startTime),
    );
    const unavailable = dayWindows.some((row) => row.status === "unavailable");
    if (unavailable || (dayWindows.length > 0 && !covered)) {
      findings.push({
        ruleId: "availability.window",
        status: "BLOCK",
        message: "המשמרת אינה מכוסה בחלון הזמינות שהוגש.",
      });
    }
  }

  const hours = durationHours(shift.startDate, shift.startTime, shift.endTime);
  if (hours !== state.laborRules.patrolShiftHours && hours !== 12) {
    findings.push({
      ruleId: "g1.shift.duration",
      status: "BLOCK",
      message: "תבנית רגילה מאפשרת משמרת של 8 שעות. מבנה 12 שעות נשאר חריג מתוארך.",
    });
  }

  const weekHours =
    assignedShifts
      .filter((item) => item.weekStart === shift.weekStart)
      .reduce((sum, item) => sum + durationHours(item.startDate, item.startTime, item.endTime), 0) + hours;
  if (weekHours > 58) {
    findings.push({
      ruleId: "hours.weekly.max",
      status: "BLOCK",
      message: "חריגה ממכסת השעות השבועית המרבית ללא היתר.",
    });
  } else if (weekHours > state.laborRules.weeklyHours) {
    findings.push({
      ruleId: "hours.weekly",
      status: "WARNING",
      message: "העובד מתקרב או עובר את שבוע העבודה הרגיל.",
    });
  }

  const dayHours =
    assignedShifts
      .filter((item) => item.startDate === shift.startDate)
      .reduce((sum, item) => sum + durationHours(item.startDate, item.startTime, item.endTime), 0) + hours;
  if (dayHours > state.laborRules.dailyHoursMax) {
    findings.push({
      ruleId: "hours.daily",
      status: "BLOCK",
      message: "חריגה ממכסת השעות היומית ללא היתר.",
    });
  }

  if (findings.length === 0) {
    findings.push({ ruleId: "pass", status: "PASS", message: "כל הבדיקות עברו." });
  }
  return findings;
}

export function worstStatus(findings: ComplianceFinding[]): ComplianceFinding["status"] {
  if (findings.some((item) => item.status === "BLOCK")) return "BLOCK";
  if (findings.some((item) => item.status === "APPROVAL")) return "APPROVAL";
  if (findings.some((item) => item.status === "WARNING")) return "WARNING";
  return "PASS";
}

export function canProceed(findings: ComplianceFinding[]): boolean {
  const status = worstStatus(findings);
  return status === "PASS" || status === "WARNING";
}

export function leaveDecisionFindings(leave: LeaveRecord, actorEmployeeId: string | null): ComplianceFinding[] {
  if (actorEmployeeId && actorEmployeeId === leave.employeeId) {
    return [{ ruleId: "leave.self", status: "BLOCK", message: "לא ניתן לאשר חופשה של עצמך." }];
  }
  return [{ ruleId: "pass", status: "PASS", message: "ניתן להחליט." }];
}

export function assignmentById(assignments: AssignmentRecord[], id: string) {
  return assignments.find((row) => row.id === id) ?? null;
}
