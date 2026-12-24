import { describe, expect, it } from "vitest";
import { createInitialRosterState, seedTemplates } from "../catalog";
import { weekStaffing } from "../derived";
import {
  addShiftOfType,
  assignWorker,
  cancelInstance,
  updateInstanceHeadcount,
  updateInstanceTimes,
} from "../ops";
import { normalizeRosterState } from "../storage";
import { generateWeek, templateInstanceId } from "../week";

const WEEK = "2026-12-20";
const NOW = "2026-12-20T08:00:00.000Z";

function weekState() {
  return generateWeek(createInitialRosterState(), WEEK, NOW);
}

describe("another shift of the same type", () => {
  it("adds a second morning shift and keeps the original shift and templates", () => {
    const generated = weekState();
    const originalId = templateInstanceId("shefela-2-sun-morning", WEEK);
    const before = weekStaffing(generated, WEEK);
    const added = addShiftOfType(generated, "shefela-2", WEEK, "morning", NOW);
    expect(added.ok).toBe(true);
    if (!added.ok) return;

    const mornings = added.state.instances.filter(
      (instance) =>
        instance.unitId === "shefela-2" &&
        instance.startDate === WEEK &&
        instance.shiftType === "morning" &&
        !instance.cancelled,
    );
    const original = mornings.find((instance) => instance.id === originalId);
    const extra = mornings.find((instance) => instance.id !== originalId);
    expect(mornings).toHaveLength(2);
    expect(original?.startTime).toBe("05:00");
    expect(original?.endTime).toBe("13:00");
    expect(extra?.source).toBe("manual");
    expect(extra?.startTime).toBe("05:00");
    expect(extra?.endTime).toBe("13:00");
    expect(extra?.requiredHeadcount).toBe(1);
    expect(
      added.state.assignments.some(
        (assignment) => assignment.shiftInstanceId === extra?.id,
      ),
    ).toBe(false);
    expect(weekStaffing(added.state, WEEK).required).toBe(before.required + 1);
    expect(added.state.templates).toEqual(seedTemplates());
    expect(added.state.assignmentLog.at(-1)?.action).toBe("add");

    const reloaded = normalizeRosterState(added.state);
    expect(
      reloaded.instances.filter(
        (instance) =>
          instance.unitId === "shefela-2" &&
          instance.startDate === WEEK &&
          instance.shiftType === "morning" &&
          !instance.cancelled,
      ),
    ).toHaveLength(2);
  });

  it("keeps hours, headcount, and assignments independent of the original shift", () => {
    const generated = weekState();
    const originalId = templateInstanceId("shefela-2-sun-morning", WEEK);
    const added = addShiftOfType(generated, "shefela-2", WEEK, "morning", NOW);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const extra = added.state.instances.find(
      (instance) =>
        instance.unitId === "shefela-2" &&
        instance.startDate === WEEK &&
        instance.shiftType === "morning" &&
        instance.source === "manual",
    );
    expect(extra).toBeTruthy();
    if (!extra) return;

    const timed = updateInstanceTimes(
      added.state,
      extra.id,
      { shiftType: "morning", startTime: "06:00", endTime: "14:00" },
      NOW,
    );
    expect(timed.ok).toBe(true);
    if (!timed.ok) return;
    const staffed = updateInstanceHeadcount(timed.state, extra.id, 2, NOW);
    expect(staffed.ok).toBe(true);
    if (!staffed.ok) return;
    const assigned = assignWorker(staffed.state, extra.id, "worker-01", NOW);
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;

    const original = assigned.state.instances.find((instance) => instance.id === originalId);
    const updatedExtra = assigned.state.instances.find((instance) => instance.id === extra.id);
    expect(original?.startTime).toBe("05:00");
    expect(original?.endTime).toBe("13:00");
    expect(original?.requiredHeadcount).toBe(
      generated.instances.find((instance) => instance.id === originalId)?.requiredHeadcount,
    );
    expect(updatedExtra?.startTime).toBe("06:00");
    expect(updatedExtra?.endTime).toBe("14:00");
    expect(updatedExtra?.requiredHeadcount).toBe(2);
    expect(
      assigned.state.assignments.filter(
        (assignment) => assignment.shiftInstanceId === originalId,
      ),
    ).toHaveLength(0);
    expect(
      assigned.state.assignments.filter(
        (assignment) => assignment.shiftInstanceId === extra.id,
      ),
    ).toHaveLength(1);
  });

  it("blocks deleting the extra shift while a worker is assigned", () => {
    const generated = weekState();
    const added = addShiftOfType(generated, "shefela-2", WEEK, "morning", NOW);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const extra = added.state.instances.find(
      (instance) =>
        instance.unitId === "shefela-2" &&
        instance.startDate === WEEK &&
        instance.shiftType === "morning" &&
        instance.source === "manual",
    );
    expect(extra).toBeTruthy();
    if (!extra) return;

    const assigned = assignWorker(added.state, extra.id, "worker-01", NOW);
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;

    const deleted = cancelInstance(assigned.state, extra.id, NOW);
    expect(deleted.ok).toBe(false);
    if (deleted.ok) return;
    expect(deleted.error).toContain("אבי אביב");
    expect(
      assigned.state.instances.find((instance) => instance.id === extra.id)?.cancelled,
    ).toBe(false);
    expect(
      assigned.state.instances.find(
        (instance) => instance.id === templateInstanceId("shefela-2-sun-morning", WEEK),
      )?.cancelled,
    ).toBe(false);
  });
});
