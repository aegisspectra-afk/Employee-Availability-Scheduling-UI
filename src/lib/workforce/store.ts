import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { addCalendarDays, weekdayOfDate } from "@/lib/roster/time";
import { createSeedState } from "./seed";
import type { AuditEntry, WorkforceState } from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "workforce.json");

let memory: WorkforceState | null = null;

function load(): WorkforceState {
  if (memory) return memory;
  try {
    const raw = readFileSync(DATA_FILE, "utf8");
    memory = JSON.parse(raw) as WorkforceState;
    return memory;
  } catch {
    memory = createSeedState();
    persist(memory);
    return memory;
  }
}

function persist(state: WorkforceState) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DATA_FILE, JSON.stringify(state, null, 2));
}

export function getState(): WorkforceState {
  return load();
}

export function updateState(mutator: (state: WorkforceState) => void): WorkforceState {
  const state = load();
  mutator(state);
  persist(state);
  return state;
}

export function resetState(): WorkforceState {
  memory = createSeedState();
  persist(memory);
  return memory;
}

export function audit(state: WorkforceState, actorUserId: string, action: string, detail: string) {
  const entry: AuditEntry = {
    id: randomUUID(),
    at: new Date().toISOString(),
    actorUserId,
    action,
    detail,
  };
  state.audit.unshift(entry);
}

export function generateWeek(state: WorkforceState, weekStart: string) {
  const existing = state.shifts.some((shift) => shift.weekStart === weekStart);
  if (existing) return;
  for (let day = 0; day < 7; day += 1) {
    const startDate = addCalendarDays(weekStart, day);
    const weekday = weekdayOfDate(startDate);
    for (const template of state.templates.filter((item) => item.weekday === weekday)) {
      state.shifts.push({
        id: `${template.id}@${startDate}`,
        organizationId: "45",
        unitId: template.unitId,
        weekStart,
        startDate,
        shiftType: template.shiftType,
        startTime: template.startTime,
        endTime: template.endTime,
        requiredHeadcount: 1,
        cancelled: false,
        published: false,
      });
    }
  }
}

export function newId(): string {
  return randomUUID();
}
