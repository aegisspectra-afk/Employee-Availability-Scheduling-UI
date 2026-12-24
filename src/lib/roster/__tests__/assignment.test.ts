import { describe, expect, it } from "vitest";
import { createInitialRosterState } from "../catalog";
import { candidateForShift } from "../candidates";
import {
  assignWorker,
  moveAssignment,
  relocateAssignment,
  removeAssignment,
  submitWorkerAvailability,
} from "../ops";
import { generateWeek, templateInstanceId } from "../week";

const WEEK = "2026-12-20";
const NOW = "2026-12-20T08:00:00.000Z";

function weekState() {
  return generateWeek(createInitialRosterState(), WEEK, NOW);
}

describe("manual assignment blockers", () => {
  it("refuses the same worker twice on one shift", () => {
    const generated = weekState();
    const instance = {
      ...generated.instances[0],
      requiredHeadcount: 2,
    };
    const state = {
      ...generated,
      instances: generated.instances.map((item) =>
        item.id === instance.id ? instance : item,
      ),
    };
    const first = assignWorker(state, instance.id, "worker-01", NOW);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = assignWorker(first.state, instance.id, "worker-01", NOW);
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toBe("העובד כבר משובץ במשמרת זו");
  });

  it("refuses a full shift", () => {
    const generated = weekState();
    const first = assignWorker(
      generated,
      generated.instances[0].id,
      "worker-01",
      NOW,
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = assignWorker(
      first.state,
      generated.instances[0].id,
      "worker-02",
      NOW,
    );
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toBe("המשמרת מלאה");
  });

  it("refuses an inactive worker", () => {
    const generated = weekState();
    const state = {
      ...generated,
      workers: generated.workers.map((worker) =>
        worker.id === "worker-01" ? { ...worker, active: false } : worker,
      ),
    };
    const result = assignWorker(state, generated.instances[0].id, "worker-01", NOW);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("העובד אינו פעיל");
  });

  it("refuses overlapping shifts, including overnight", () => {
    const generated = weekState();
    const nightId = templateInstanceId("shefela-2-sun-night", WEEK);
    const overlapId = templateInstanceId("gad-3-mon-night", "2026-12-21");
    const first = assignWorker(generated, nightId, "worker-01", NOW);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = assignWorker(first.state, overlapId, "worker-01", NOW);
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toBe("העובד כבר משובץ במשמרת חופפת");
  });

  it("refuses a touching shift because rest is under 8 hours", () => {
    const generated = weekState();
    const nightId = templateInstanceId("shefela-2-sun-night", WEEK);
    const morningId = templateInstanceId("shefela-2-mon-morning", "2026-12-21");
    const first = assignWorker(generated, nightId, "worker-01", NOW);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = assignWorker(first.state, morningId, "worker-01", NOW);
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toBe("אין 8 שעות מנוחה בין המשמרות");
  });

  it("allows exactly 8 hours of rest", () => {
    const generated = weekState();
    const nightId = templateInstanceId("shefela-2-sun-night", WEEK);
    const afternoonId = templateInstanceId("shefela-2-mon-afternoon", "2026-12-21");
    const first = assignWorker(generated, nightId, "worker-01", NOW);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = assignWorker(first.state, afternoonId, "worker-01", NOW);
    expect(second.ok).toBe(true);
  });

  it("moves and removes an assignment", () => {
    const generated = weekState();
    const sourceId = generated.instances[0].id;
    const targetId = generated.instances[1].id;
    const assigned = assignWorker(generated, sourceId, "worker-01", NOW);
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    const assignmentId = assigned.state.assignments[0].id;

    const moved = moveAssignment(assigned.state, assignmentId, targetId, NOW);
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(moved.state.assignments[0]?.shiftInstanceId).toBe(targetId);

    const removed = removeAssignment(moved.state, assignmentId);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.state.assignments).toEqual([]);
  });

  it("keeps assignments when availability is submitted", () => {
    const generated = weekState();
    const assigned = assignWorker(
      generated,
      generated.instances[0].id,
      "worker-01",
      NOW,
    );
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    const submitted = submitWorkerAvailability(
      assigned.state,
      {
        workerId: "worker-02",
        weekId: WEEK,
        available: [{ day: 0, shift: "morning" }],
      },
      NOW,
    );
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;
    expect(submitted.state.assignments).toEqual(assigned.state.assignments);
  });

  it("refuses rest under 8 hours across the week boundary", () => {
    const current = weekState();
    const nextWeek = generateWeek(current, "2026-12-27", NOW);
    const saturdayNight = templateInstanceId("shefela-2-sat-night", "2026-12-26");
    const sundayMorning = templateInstanceId("shefela-2-sun-morning", "2026-12-27");
    const first = assignWorker(nextWeek, saturdayNight, "worker-01", NOW);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = assignWorker(first.state, sundayMorning, "worker-01", NOW);
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toBe("אין 8 שעות מנוחה בין המשמרות");
  });

  it("allows exactly 8 hours of rest across the week boundary", () => {
    const current = weekState();
    const nextWeek = generateWeek(current, "2026-12-27", NOW);
    const saturdayNight = templateInstanceId("shefela-2-sat-night", "2026-12-26");
    const sundayAfternoon = templateInstanceId("shefela-2-sun-afternoon", "2026-12-27");
    const first = assignWorker(nextWeek, saturdayNight, "worker-01", NOW);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = assignWorker(first.state, sundayAfternoon, "worker-01", NOW);
    expect(second.ok).toBe(true);
  });

  it("keeps a worker who did not submit assignable and labels them לא הגיש", () => {
    const generated = weekState();
    const instance = generated.instances.find(
      (item) => item.id === templateInstanceId("shefela-2-sun-morning", WEEK),
    );
    expect(instance).toBeTruthy();
    if (!instance) return;
    const worker = generated.workers[0];
    expect(candidateForShift(generated, instance, worker).label).toBe("לא הגיש");
    expect(candidateForShift(generated, instance, worker).tone).toBe("white");
    const assigned = assignWorker(generated, instance.id, worker.id, NOW);
    expect(assigned.ok).toBe(true);
  });

  it("marks a submitted worker red when this shift was not offered", () => {
    const generated = weekState();
    const instance = generated.instances.find(
      (item) => item.id === templateInstanceId("shefela-2-sun-morning", WEEK),
    );
    expect(instance).toBeTruthy();
    if (!instance) return;
    const submitted = submitWorkerAvailability(
      generated,
      {
        workerId: "worker-01",
        weekId: WEEK,
        available: [{ day: 0, shift: "afternoon" }],
      },
      NOW,
    );
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;
    const candidate = candidateForShift(
      submitted.state,
      instance,
      submitted.state.workers[0],
    );
    expect(candidate.tone).toBe("red");
    const assigned = assignWorker(submitted.state, instance.id, "worker-01", NOW);
    expect(assigned.ok).toBe(false);
  });

  it("swaps two workers in one state change and logs the swap", () => {
    const generated = weekState();
    const morningId = templateInstanceId("shefela-2-sun-morning", WEEK);
    const nightId = templateInstanceId("shefela-2-sun-night", WEEK);
    const first = assignWorker(generated, morningId, "worker-01", NOW);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = assignWorker(first.state, nightId, "worker-02", NOW);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    const morningAssignment = second.state.assignments.find(
      (item) => item.shiftInstanceId === morningId,
    );
    const nightAssignment = second.state.assignments.find(
      (item) => item.shiftInstanceId === nightId,
    );
    expect(morningAssignment && nightAssignment).toBeTruthy();
    if (!morningAssignment || !nightAssignment) return;
    const swapped = relocateAssignment(
      second.state,
      morningAssignment.id,
      nightId,
      nightAssignment.id,
      NOW,
    );
    expect(swapped.ok).toBe(true);
    if (!swapped.ok) return;
    expect(
      swapped.state.assignments.find((item) => item.id === morningAssignment.id)
        ?.shiftInstanceId,
    ).toBe(nightId);
    expect(
      swapped.state.assignments.find((item) => item.id === nightAssignment.id)
        ?.shiftInstanceId,
    ).toBe(morningId);
    expect(swapped.state.assignmentLog.at(-1)?.action).toBe("swap");
  });

  it("leaves both assignments unchanged when a swap breaks rest", () => {
    const generated = weekState();
    const nightId = templateInstanceId("shefela-2-sun-night", WEEK);
    const morningId = templateInstanceId("shefela-2-mon-morning", "2026-12-21");
    const afternoonId = templateInstanceId("gad-1-mon-afternoon", "2026-12-21");
    const first = assignWorker(generated, nightId, "worker-01", NOW);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = assignWorker(first.state, afternoonId, "worker-01", NOW);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    const third = assignWorker(second.state, morningId, "worker-02", NOW);
    expect(third.ok).toBe(true);
    if (!third.ok) return;
    const afternoonAssignment = third.state.assignments.find(
      (item) => item.shiftInstanceId === afternoonId,
    );
    const morningAssignment = third.state.assignments.find(
      (item) => item.shiftInstanceId === morningId,
    );
    expect(afternoonAssignment && morningAssignment).toBeTruthy();
    if (!afternoonAssignment || !morningAssignment) return;
    const before = third.state.assignments;
    const swapped = relocateAssignment(
      third.state,
      afternoonAssignment.id,
      morningId,
      morningAssignment.id,
      NOW,
    );
    expect(swapped.ok).toBe(false);
    expect(third.state.assignments).toEqual(before);
  });
});
