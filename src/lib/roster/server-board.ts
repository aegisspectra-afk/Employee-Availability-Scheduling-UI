import { createInitialRosterState, PATROL_UNITS, seedTemplates } from "./catalog";
import { ROSTER_STORAGE_VERSION } from "./constants";
import type { RosterState, ShiftInstance, Worker } from "./types";
import { seedWorkers } from "./workers";

export type ServerScheduleBoard = {
  weekStart: string;
  units: Array<{ id: string; nameHe: string }>;
  shifts: Array<{
    id: string;
    unitId: string;
    weekStart: string;
    startDate: string;
    shiftType: ShiftInstance["shiftType"];
    startTime: string;
    endTime: string;
    requiredHeadcount: number;
    cancelled: boolean;
    published: boolean;
  }>;
  assignments: Array<{
    id: string;
    shiftId: string;
    employeeId: string;
    state: "draft" | "published";
  }>;
  employees: Array<{ id: string; fullName: string; homeUnitId?: string | null }>;
  versions?: Array<{ weekStart: string }>;
};

export function workerIdForEmployee(employeeId: string): string {
  const match = /^emp-(\d+)$/.exec(employeeId);
  return match ? `worker-${match[1]}` : employeeId;
}

export function employeeIdForWorker(workerId: string): string {
  const match = /^worker-(\d+)$/.exec(workerId);
  return match ? `emp-${match[1]}` : workerId;
}

function workersFromEmployees(
  employees: ServerScheduleBoard["employees"],
): Worker[] {
  if (employees.length === 0) return seedWorkers();
  const seeded = new Map(seedWorkers().map((worker) => [worker.displayName, worker]));
  return employees.map((employee) => {
    const known = seeded.get(employee.fullName);
    return {
      id: workerIdForEmployee(employee.id),
      displayName: employee.fullName,
      active: true,
      role: known?.role ?? "",
      unit: employee.homeUnitId ?? known?.unit ?? "",
    };
  });
}

export function rosterStateFromServer(board: ServerScheduleBoard, now = new Date().toISOString()): RosterState {
  const base = createInitialRosterState();
  const unitIds = new Set(board.units.map((unit) => unit.id));
  const instances: ShiftInstance[] = board.shifts.map((shift) => ({
    id: shift.id,
    unitId: shift.unitId,
    startDate: shift.startDate,
    weekId: shift.weekStart,
    templateId: shift.id.includes("@") ? shift.id.slice(0, shift.id.indexOf("@")) : null,
    shiftType: shift.shiftType,
    startTime: shift.startTime,
    endTime: shift.endTime,
    requiredHeadcount: shift.requiredHeadcount,
    source: shift.id.startsWith("manual-") ? "manual" : "template",
    cancelled: shift.cancelled,
    createdAt: now,
    updatedAt: now,
  }));
  const published =
    board.shifts.some((shift) => shift.published) ||
    (board.versions ?? []).some((version) => version.weekStart === board.weekStart);

  return {
    ...base,
    version: ROSTER_STORAGE_VERSION,
    units: PATROL_UNITS.filter((unit) => unitIds.size === 0 || unitIds.has(unit.id)).map((unit) => {
      const named = board.units.find((item) => item.id === unit.id);
      return named ? { ...unit, nameHe: named.nameHe } : { ...unit };
    }),
    templates: seedTemplates(),
    instances,
    assignments: board.assignments.map((assignment) => ({
      id: assignment.id,
      shiftInstanceId: assignment.shiftId,
      workerId: workerIdForEmployee(assignment.employeeId),
      assignedAt: now,
    })),
    workers: workersFromEmployees(board.employees),
    generatedWeekIds: [board.weekStart],
    publishedWeekIds: published ? [board.weekStart] : [],
  };
}

export function mergeLocalBoardExtras(server: RosterState, local: RosterState): RosterState {
  const localWorkers = new Map(local.workers.map((worker) => [worker.id, worker]));
  return {
    ...server,
    workers: server.workers.map((worker) => {
      const previous = localWorkers.get(worker.id);
      return previous
        ? { ...worker, role: previous.role, unit: previous.unit || worker.unit }
        : worker;
    }),
    specialShifts: local.specialShifts ?? [],
    availabilitySubmissions: local.availabilitySubmissions ?? [],
    assignmentLog: local.assignmentLog ?? [],
  };
}
