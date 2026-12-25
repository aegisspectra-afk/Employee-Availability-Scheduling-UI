import { describe, expect, it } from "vitest";
import { emptyCells } from "../availability-cycle";
import {
  AvailabilityError,
  reopenSubmission,
  saveDraft,
  submissionSummary,
  submitAvailability,
} from "../availability-submissions";
import { createSeedState } from "../seed";
import type { SessionUser } from "../types";

const officer: SessionUser = {
  userId: "user-officer",
  displayName: "סייר",
  role: "patrol_officer",
  organizationIds: ["45"],
  unitIds: [],
  employeeId: "emp-01",
  portal: "employee",
  mustChangePassword: false,
  capabilities: [],
};

const manager: SessionUser = {
  userId: "user-vp",
  displayName: "סמנכ״ל",
  role: "vp",
  organizationIds: ["45"],
  unitIds: [],
  employeeId: null,
  portal: "management",
  mustChangePassword: false,
  capabilities: [],
};

const beforeDeadline = new Date("2026-12-28T08:00:00.000Z");
const afterDeadline = new Date("2026-12-30T08:00:00.000Z");

function filled() {
  return emptyCells("2027-01-03").map((cell) => ({ ...cell, status: "available" as const }));
}

describe("availability submissions", () => {
  it("lets an employee save a draft and rejects a final submit before all 21 cells are answered", () => {
    const state = createSeedState();
    const draft = saveDraft(state, officer, "emp-01", emptyCells("2027-01-03"), beforeDeadline);
    expect(draft.status).toBe("draft");
    expect(state.availabilitySubmissions).toHaveLength(1);
    expect(() => submitAvailability(state, officer, "emp-01", draft.cells, beforeDeadline)).toThrow(AvailabilityError);
    const submitted = submitAvailability(state, officer, "emp-01", filled(), beforeDeadline);
    expect(submitted.status).toBe("submitted");
    expect(submitted.submissionType).toBe("self_submitted");
    expect(submitted.submittedBy).toBe("user-officer");
    expect(state.availabilitySubmissions).toHaveLength(1);
  });

  it("rejects an employee edit after Wednesday 10:00 and still allows a manager", () => {
    const state = createSeedState();
    submitAvailability(state, officer, "emp-01", filled(), beforeDeadline);
    expect(() => saveDraft(state, officer, "emp-01", filled(), afterDeadline)).toThrow(/המועד/);
    expect(() => submitAvailability(state, officer, "emp-02", filled(), beforeDeadline)).toThrow(/עובד אחר/);
    const changed = filled().map((cell, index) => (index === 0 ? { ...cell, status: "unavailable" as const } : cell));
    const updated = submitAvailability(state, manager, "emp-01", changed, afterDeadline);
    expect(updated.submissionType).toBe("manager_modified");
    expect(updated.submittedBy).toBe("user-vp");
    expect(updated.employeeId).toBe("emp-01");
    expect(state.availabilityAudit[0]?.actorId).toBe("user-vp");
  });

  it("counts only real submissions and does not invent pending employees as unavailable", () => {
    const state = createSeedState();
    const before = submissionSummary(state, manager, beforeDeadline);
    expect(before.expected).toBe(44);
    expect(before.submitted).toBe(0);
    expect(before.pending).toBe(44);
    expect(before.rows.every((row) => row.status === "draft" && row.answered === 0)).toBe(true);
    submitAvailability(state, manager, "emp-02", filled(), beforeDeadline);
    const after = submissionSummary(state, manager, beforeDeadline);
    expect(after.submitted).toBe(1);
    expect(after.rows.find((row) => row.employeeId === "emp-02")?.submissionType).toBe("manager_submitted");
    reopenSubmission(state, manager, "emp-02", beforeDeadline);
    expect(state.availabilitySubmissions[0]?.status).toBe("draft");
  });
});
