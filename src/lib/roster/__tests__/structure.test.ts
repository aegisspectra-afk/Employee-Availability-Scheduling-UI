import { describe, expect, it } from "vitest";
import { createInitialRosterState, seedTemplates } from "../catalog";
import { weekStaffing } from "../derived";
import {
  applyDayStructure,
  assignWorker,
  cancelInstance,
  updateInstanceTimes,
} from "../ops";
import { previewDayStructure } from "../structure";
import { instanceDurationHours } from "../time";
import { generateWeek, templateInstanceId } from "../week";

const WEEK = "2026-12-20";
const NOW = "2026-12-20T08:00:00.000Z";
const MONDAY = "2026-12-21";

function weekState() {
  return generateWeek(createInitialRosterState(), WEEK, NOW);
}

describe("shift delete and 12-hour dated shifts", () => {
  it("counts 12 hours from the real clocks, including overnight", () => {
    expect(
      instanceDurationHours({
        startDate: WEEK,
        startTime: "07:00",
        endTime: "19:00",
      }),
    ).toBe(12);
    expect(
      instanceDurationHours({
        startDate: WEEK,
        startTime: "19:00",
        endTime: "07:00",
      }),
    ).toBe(12);
  });

  it("allows a dated shift to become 12 hours without changing the template", () => {
    const generated = weekState();
    const targetId = templateInstanceId("shefela-2-sun-night", WEEK);
    const edited = updateInstanceTimes(
      generated,
      targetId,
      { shiftType: "night", startTime: "19:00", endTime: "07:00" },
      NOW,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;

    const instance = edited.state.instances.find((item) => item.id === targetId);
    const template = edited.state.templates.find(
      (item) => item.id === "shefela-2-sun-night",
    );
    expect(instance?.startTime).toBe("19:00");
    expect(instance?.endTime).toBe("07:00");
    expect(instance && instanceDurationHours(instance)).toBe(12);
    expect(template?.startTime).toBe("21:00");
    expect(template?.endTime).toBe("05:00");
  });

  it("blocks deleting a shift that still has an assignment", () => {
    const generated = weekState();
    const targetId = templateInstanceId("shefela-2-sun-morning", WEEK);
    const assigned = assignWorker(generated, targetId, "worker-01", NOW);
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;

    const deleted = cancelInstance(assigned.state, targetId, NOW);
    expect(deleted.ok).toBe(false);
    if (deleted.ok) return;
    expect(deleted.error).toContain("אבי אביב");
    expect(
      assigned.state.instances.find((item) => item.id === targetId)?.cancelled,
    ).toBe(false);
    expect(
      assigned.state.assignments.some(
        (assignment) => assignment.shiftInstanceId === targetId,
      ),
    ).toBe(true);
  });

  it("deletes an empty shift, logs it, and lowers the week metrics", () => {
    const generated = weekState();
    const targetId = templateInstanceId("shefela-2-sun-morning", WEEK);
    const before = weekStaffing(generated, WEEK);
    const deleted = cancelInstance(generated, targetId, NOW);
    expect(deleted.ok).toBe(true);
    if (!deleted.ok) return;

    expect(
      deleted.state.instances.find((item) => item.id === targetId)?.cancelled,
    ).toBe(true);
    expect(deleted.state.assignmentLog.at(-1)?.action).toBe("delete");
    expect(weekStaffing(deleted.state, WEEK).required).toBe(before.required - 1);
    expect(deleted.state.templates).toEqual(generated.templates);
  });

  it("changes one unit day to two 12-hour shifts and keeps assignments", () => {
    const generated = weekState();
    const morningId = templateInstanceId("shefela-2-sun-morning", WEEK);
    const afternoonId = templateInstanceId("shefela-2-sun-afternoon", WEEK);
    const nightId = templateInstanceId("shefela-2-sun-night", WEEK);
    const assigned = assignWorker(generated, morningId, "worker-01", NOW);
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;

    const preview = previewDayStructure(
      assigned.state,
      "shefela-2",
      WEEK,
      "two-twelve",
    );
    expect(preview.blockedNames).toEqual([]);
    expect(
      preview.shifts.find((shift) => shift.instanceId === afternoonId)?.action,
    ).toBe("cancel");

    const changed = applyDayStructure(
      assigned.state,
      "shefela-2",
      WEEK,
      "two-twelve",
      NOW,
    );
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;

    const morning = changed.state.instances.find((item) => item.id === morningId);
    const afternoon = changed.state.instances.find(
      (item) => item.id === afternoonId,
    );
    const night = changed.state.instances.find((item) => item.id === nightId);
    expect(morning?.startTime).toBe("07:00");
    expect(morning?.endTime).toBe("19:00");
    expect(morning && instanceDurationHours(morning)).toBe(12);
    expect(afternoon?.cancelled).toBe(true);
    expect(night?.startTime).toBe("19:00");
    expect(night?.endTime).toBe("07:00");
    expect(night && instanceDurationHours(night)).toBe(12);
    expect(
      changed.state.assignments.some(
        (assignment) =>
          assignment.shiftInstanceId === morningId &&
          assignment.workerId === "worker-01",
      ),
    ).toBe(true);
    expect(changed.state.templates).toEqual(seedTemplates());
    expect(changed.state.assignmentLog.at(-1)?.action).toBe("structure");
  });

  it("refuses a 12-hour structure change while a cancelled shift still has workers", () => {
    const generated = weekState();
    const afternoonId = templateInstanceId("shefela-2-sun-afternoon", WEEK);
    const assigned = assignWorker(generated, afternoonId, "worker-01", NOW);
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;

    const preview = previewDayStructure(
      assigned.state,
      "shefela-2",
      WEEK,
      "two-twelve",
    );
    expect(preview.blockedNames).toContain("אבי אביב");

    const changed = applyDayStructure(
      assigned.state,
      "shefela-2",
      WEEK,
      "two-twelve",
      NOW,
    );
    expect(changed.ok).toBe(false);
    if (changed.ok) return;
    expect(changed.error).toContain("אבי אביב");
    expect(
      assigned.state.instances.find((item) => item.id === afternoonId)?.cancelled,
    ).toBe(false);
    expect(
      assigned.state.assignments.some(
        (assignment) => assignment.shiftInstanceId === afternoonId,
      ),
    ).toBe(true);
  });

  it("restores the unit template hours for that weekday without rewriting templates", () => {
    const generated = weekState();
    const changed = applyDayStructure(
      generated,
      "shefela-2",
      WEEK,
      "two-twelve",
      NOW,
    );
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;

    const restored = applyDayStructure(
      changed.state,
      "shefela-2",
      WEEK,
      "three-eight",
      NOW,
    );
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;

    const morning = restored.state.instances.find(
      (item) => item.id === templateInstanceId("shefela-2-sun-morning", WEEK),
    );
    const afternoon = restored.state.instances.find(
      (item) => item.id === templateInstanceId("shefela-2-sun-afternoon", WEEK),
    );
    const night = restored.state.instances.find(
      (item) => item.id === templateInstanceId("shefela-2-sun-night", WEEK),
    );
    expect(morning?.cancelled).toBe(false);
    expect(morning?.startTime).toBe("05:00");
    expect(morning?.endTime).toBe("13:00");
    expect(afternoon?.cancelled).toBe(false);
    expect(afternoon?.startTime).toBe("13:00");
    expect(afternoon?.endTime).toBe("21:00");
    expect(night?.startTime).toBe("21:00");
    expect(night?.endTime).toBe("05:00");
    expect(restored.state.templates).toEqual(generated.templates);
  });

  it("does not invent template hours for a unit that has no morning template", () => {
    const generated = weekState();
    const preview = previewDayStructure(
      generated,
      "shefela-3",
      WEEK,
      "three-eight",
    );
    expect(preview.shifts.some((shift) => shift.shiftType === "morning")).toBe(
      false,
    );

    const restored = applyDayStructure(
      generated,
      "shefela-3",
      WEEK,
      "three-eight",
      NOW,
    );
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(
      restored.state.instances.some(
        (instance) =>
          instance.unitId === "shefela-3" &&
          instance.startDate === WEEK &&
          instance.shiftType === "morning" &&
          !instance.cancelled,
      ),
    ).toBe(false);
    expect(restored.state.templates).toEqual(generated.templates);
  });

  it("keeps the 8-hour rest check on a 12-hour overnight shift", () => {
    const generated = weekState();
    const nightId = templateInstanceId("shefela-2-sun-night", WEEK);
    const edited = updateInstanceTimes(
      generated,
      nightId,
      { shiftType: "night", startTime: "19:00", endTime: "07:00" },
      NOW,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;

    const assigned = assignWorker(edited.state, nightId, "worker-01", NOW);
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;

    const tooSoon = templateInstanceId("shefela-2-mon-morning", MONDAY);
    const early = updateInstanceTimes(
      assigned.state,
      tooSoon,
      { shiftType: "morning", startTime: "10:00", endTime: "18:00" },
      NOW,
    );
    expect(early.ok).toBe(true);
    if (!early.ok) return;
    const refused = assignWorker(early.state, tooSoon, "worker-01", NOW);
    expect(refused.ok).toBe(false);
    if (refused.ok) return;
    expect(refused.error).toContain("8 שעות");

    const later = updateInstanceTimes(
      early.state,
      tooSoon,
      { shiftType: "morning", startTime: "15:00", endTime: "23:00" },
      NOW,
    );
    expect(later.ok).toBe(true);
    if (!later.ok) return;
    const allowed = assignWorker(later.state, tooSoon, "worker-01", NOW);
    expect(allowed.ok).toBe(true);
  });
});
