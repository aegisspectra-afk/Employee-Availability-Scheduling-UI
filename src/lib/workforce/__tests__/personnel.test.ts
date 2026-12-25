import { describe, expect, it } from "vitest";
import { createSeedState } from "../seed";
import { generateWeek } from "../store";
import { operationalStatus, personnelSummary } from "../personnel";

describe("personnel status", () => {
  it("keeps unset employment as unknown and does not invent availability", () => {
    const state = createSeedState();
    const employee = state.employees[1];
    expect(operationalStatus(state, employee)).toBe("UNKNOWN");
    const unverified = createSeedState();
    unverified.employees.forEach((item) => {
      item.employmentStatus = null;
    });
    expect(personnelSummary(unverified, unverified.employees).available).toBeNull();
  });

  it("marks a verified active employee available until a published assignment exists", () => {
    const state = createSeedState();
    generateWeek(state, "2026-12-20");
    const employee = state.employees[1];
    employee.employmentStatus = "ACTIVE";
    expect(operationalStatus(state, employee)).toBe("AVAILABLE");
  });
});
