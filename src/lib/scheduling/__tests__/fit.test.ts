import { describe, expect, it } from "vitest";
import type { PersistedState } from "../../types";
import {
  createEmptyEntries,
  createWeekAvailability,
  setEntryStatus,
} from "../../availability-utils";
import { createDemoEntries, createInitialState } from "../../demo-data";
import { createInitialScheduling, getEmployeeById, ROSTER } from "../demo-data";
import { DEFAULT_RULES } from "../constants";
import {
  applyAssignment,
  evaluateCandidates,
  evaluateSlotFit,
  previewReplacement,
  tryAssign,
} from "../service";
import { dateForDay } from "../time";
import type { Assignment, ShiftSlot } from "../types";

/** Sunday 2026-11-29 … Saturday 2026-12-05 */
const W = "2026-11-29";

function makeState(overrides?: Partial<PersistedState>): PersistedState {
  const base = createInitialState();
  return {
    ...base,
    currentWeekId: W,
    weeks: { ...base.weeks, [W]: createWeekAvailability(W, createDemoEntries()) },
    scheduling: createInitialScheduling(W),
    ...overrides,
  };
}

const slot = (dayIndex: number, shift: ShiftSlot["shift"]): ShiftSlot => ({
  date: dateForDay(W, dayIndex),
  shift,
});

const WED_MORNING = slot(3, "morning");

function fitOf(state: PersistedState, employeeId: string, s: ShiftSlot) {
  return evaluateSlotFit(state, getEmployeeById(employeeId)!, s);
}

describe("demo data", () => {
  it("has one unit with seven employees and three seeded assignments, one per shift", () => {
    const state = makeState();
    expect(ROSTER).toHaveLength(7);
    const seeded = state.scheduling.assignments;
    expect(seeded).toHaveLength(3);
    expect(new Set(seeded.map((a) => a.shift))).toEqual(
      new Set(["morning", "afternoon", "night"]),
    );
    expect(new Set(seeded.map((a) => a.employeeId)).size).toBe(3);
  });
});

describe("fit engine — required scenarios", () => {
  it("1. available employee with no conflicts is green", () => {
    const fit = fitOf(makeState(), "emp-2", WED_MORNING);
    expect(fit.level).toBe("green");
    expect(fit.canAssign).toBe(true);
    expect(fit.needsApproval).toBe(false);
  });

  it("2. employee who did not submit availability is grey with an explanation", () => {
    const fit = fitOf(makeState(), "emp-6", WED_MORNING);
    expect(fit.level).toBe("grey");
    expect(fit.reasons.map((r) => r.text).join(" ")).toContain("לא הגיש זמינות");
  });

  it("3. overlap with an existing (other-unit) shift is red and cannot be assigned", () => {
    const state = makeState();
    const fit = fitOf(state, "emp-5", WED_MORNING);
    expect(fit.level).toBe("red");
    expect(fit.reasons.some((r) => r.code === "overlap" && r.severity === "blocker")).toBe(true);

    const result = tryAssign(state, WED_MORNING, "emp-5", { approved: true });
    expect(result.ok).toBe(false);
  });

  it("4. night shift ending 05:00 makes the 05:00 morning shift red (insufficient rest)", () => {
    const fit = fitOf(makeState(), "emp-3", WED_MORNING);
    expect(fit.level).toBe("red");
    const rest = fit.reasons.find((r) => r.code === "rest" && r.severity === "blocker");
    expect(rest?.text).toContain("05:00");
    expect(rest?.text).toContain("ללא הפסקה");
  });

  it("5. exceeding the weekly target is orange and requires approval", () => {
    const state = makeState();
    const fit = fitOf(state, "emp-4", WED_MORNING);
    expect(fit.level).toBe("orange");
    expect(fit.needsApproval).toBe(true);
    expect(fit.hours).toMatchObject({ before: 8, after: 16, target: 12 });

    expect(tryAssign(state, WED_MORNING, "emp-4").ok).toBe(false);
    expect(tryAssign(state, WED_MORNING, "emp-4", { approved: true }).ok).toBe(true);
  });

  it("6. previewing / evaluating a replacement never changes the schedule", () => {
    const state = makeState();
    const before = JSON.stringify(state.scheduling.assignments);
    const tueNight = slot(2, "night");

    previewReplacement(state, tueNight, "emp-6");
    evaluateCandidates(state, tueNight);

    expect(JSON.stringify(state.scheduling.assignments)).toBe(before);
  });

  it("6b. a confirmed replacement updates only that slot", () => {
    const state = makeState();
    const tueNight = slot(2, "night");
    const result = tryAssign(state, tueNight, "emp-6");
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const asg = (list: Assignment[]) =>
      list.find((a) => a.date === tueNight.date && a.shift === tueNight.shift)?.employeeId;
    expect(asg(result.assignments)).toBe("emp-6");
    expect(result.assignments).toHaveLength(3);
    expect(result.notice.messages.map((m) => m.employeeName)).toEqual([
      "נועה שמש",
      "יוסי כהן",
    ]);
    // original untouched (immutability)
    expect(asg(state.scheduling.assignments)).toBe("emp-3");
  });

  it("7. cancelling leaves the original schedule identical", () => {
    const state = makeState();
    const snapshot = structuredClone(state.scheduling.assignments);
    // "cancel" = no write is performed; state must equal the original
    previewReplacement(state, slot(2, "night"), "emp-6");
    expect(state.scheduling.assignments).toEqual(snapshot);
  });

  it("8. changing the availability form immediately changes the fit", () => {
    const state = makeState();
    expect(fitOf(state, "emp-1", WED_MORNING).level).toBe("grey");

    const entries = setEntryStatus(
      state.weeks[W].entries,
      3,
      "morning",
      "available",
    );
    const updated: PersistedState = {
      ...state,
      weeks: { ...state.weeks, [W]: { ...state.weeks[W], entries } },
    };
    expect(fitOf(updated, "emp-1", WED_MORNING).level).toBe("green");
  });
});

describe("fit engine — labor & rest rules", () => {
  it("a missing certification needs manager approval but is not a hard block", () => {
    const fit = fitOf(makeState(), "emp-7", slot(3, "night"));
    expect(fit.level).not.toBe("red");
    expect(fit.canAssign).toBe(true);
    expect(fit.needsApproval).toBe(true);
    expect(fit.reasons.some((r) => r.code === "certification" && r.severity === "warning")).toBe(true);
  });

  it("rest period is a parameter, not a hard-coded value", () => {
    const state = makeState();
    state.scheduling.rules = { ...DEFAULT_RULES, minRestHours: 0 };
    expect(fitOf(state, "emp-3", WED_MORNING).level).toBe("green");

    // Mon afternoon (e2) → Mon night: 0h gap, blocked by default…
    const defaults = makeState();
    expect(fitOf(defaults, "emp-2", slot(1, "night")).level).toBe("red");
  });

  it("enforces the daily hours cap", () => {
    const state = makeState();
    state.scheduling.rules = { ...DEFAULT_RULES, minRestHours: 0 };
    const fit = fitOf(state, "emp-2", slot(1, "night")); // 8h + 8h same start date
    expect(fit.level).toBe("red");
    expect(fit.reasons.some((r) => r.code === "daily-hours" && r.severity === "blocker")).toBe(true);
  });

  it("requires 36 consecutive hours of weekly rest", () => {
    const state = makeState();
    const morning = (d: number): Assignment => {
      const s = slot(d, "morning");
      return { id: `t-${d}`, employeeId: "emp-7", ...s };
    };
    state.scheduling.assignments = [0, 1, 2, 3, 4].map(morning);
    const fit = fitOf(state, "emp-7", slot(5, "morning")); // Fri morning ends 13:00 → 35h to Sunday
    expect(fit.level).toBe("red");
    expect(fit.reasons.some((r) => r.code === "weekly-rest" && r.severity === "blocker")).toBe(true);
  });

  it("blocks above the absolute weekly cap", () => {
    const state = makeState();
    state.scheduling.rules = {
      ...DEFAULT_RULES,
      weeklyRestHours: 0,
      weeklyMaxHours: 16,
    };
    state.scheduling.assignments = [
      { id: "a", employeeId: "emp-7", ...slot(0, "morning") },
      { id: "b", employeeId: "emp-7", ...slot(1, "morning") },
    ];
    const fit = fitOf(state, "emp-7", slot(2, "morning"));
    expect(fit.level).toBe("red");
    expect(fit.reasons.some((r) => r.code === "weekly-hours" && r.severity === "blocker")).toBe(true);
  });

  it("assignment elsewhere in the week changes the fit on other shifts", () => {
    const state = makeState();
    expect(fitOf(state, "emp-2", slot(3, "morning")).level).toBe("green");
    state.scheduling.assignments = applyAssignment(
      state.scheduling.assignments,
      slot(2, "night"),
      "emp-2",
    );
    // e2 now ends a night shift at 05:00 on Wed → Wed morning is red
    expect(fitOf(state, "emp-2", slot(3, "morning")).level).toBe("red");
  });

  it("checks the neighbouring week (Saturday night → Sunday morning)", () => {
    const state = makeState();
    state.scheduling.assignments = [
      { id: "x", employeeId: "emp-5", ...slot(6, "night") },
    ];
    const nextSunday = { date: dateForDay("2026-12-06", 0), shift: "morning" as const };
    const fit = fitOf(state, "emp-5", nextSunday);
    expect(fit.level).toBe("red");
  });

  it("empty availability entries mean not submitted", () => {
    const state = makeState();
    state.weeks[W] = createWeekAvailability(W, createEmptyEntries());
    expect(fitOf(state, "emp-1", slot(2, "morning")).level).toBe("grey");
  });
});
