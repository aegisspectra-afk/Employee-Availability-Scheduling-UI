import { describe, expect, it } from "vitest";
import { createSeedState } from "../seed";
import { evaluateAssignment, worstStatus } from "../compliance";
import { generateWeek } from "../store";
import { isValidIsraeliNationalId } from "../israeli-id";

describe("israeli id", () => {
  it("accepts checksum-valid ids and rejects invalid ones", () => {
    expect(isValidIsraeliNationalId("100000009")).toBe(true);
    expect(isValidIsraeliNationalId("123456789")).toBe(false);
    expect(isValidIsraeliNationalId("123")).toBe(false);
  });
});

describe("compliance engine", () => {
  it("blocks overlapping assignments and short rest", () => {
    const state = createSeedState();
    generateWeek(state, "2026-12-20");
    const employee = state.employees[0];
    const first = state.shifts.find((shift) => shift.unitId === "shefela-2" && shift.startDate === "2026-12-20" && shift.shiftType === "morning");
    const overlap = state.shifts.find((shift) => shift.unitId === "gad-1" && shift.startDate === "2026-12-20" && shift.shiftType === "morning");
    expect(first && overlap).toBeTruthy();
    state.assignments.push({ id: "a1", shiftId: first!.id, employeeId: employee.id, state: "draft" });
    const findings = evaluateAssignment(state, employee, overlap!);
    expect(worstStatus(findings)).toBe("BLOCK");
  });

  it("does not treat missing availability as unavailable", () => {
    const state = createSeedState();
    generateWeek(state, "2026-12-20");
    const employee = state.employees[1];
    const shift = state.shifts.find((item) => item.unitId === "shefela-2" && item.shiftType === "morning")!;
    const findings = evaluateAssignment(state, employee, shift);
    expect(findings.some((item) => item.ruleId === "availability.window")).toBe(false);
  });

  it("blocks a seven-hour template and a declared weekly rest day", () => {
    const state = createSeedState();
    generateWeek(state, "2026-12-20");
    const employee = state.employees[1];
    const shift = state.shifts.find((item) => item.unitId === "shefela-2" && item.shiftType === "morning")!;
    shift.endTime = "12:00";
    expect(evaluateAssignment(state, employee, shift).some((item) => item.ruleId === "g1.shift.duration")).toBe(true);
    shift.endTime = "13:00";
    employee.weeklyRestDay = 0;
    expect(evaluateAssignment(state, employee, shift).some((item) => item.ruleId === "rest.weekly")).toBe(true);
  });

  it("keeps Gad-5 Saturday on three eight-hour shifts that cross midnight", () => {
    const state = createSeedState();
    generateWeek(state, "2026-12-20");
    const saturday = state.shifts.filter((shift) => shift.unitId === "gad-5" && shift.startDate === "2026-12-26");
    expect(saturday.map((shift) => `${shift.startTime}-${shift.endTime}`).sort()).toEqual([
      "03:30-11:30",
      "11:30-19:30",
      "19:30-03:30",
    ]);
  });
});
