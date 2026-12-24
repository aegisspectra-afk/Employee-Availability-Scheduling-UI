import { describe, expect, it } from "vitest";
import { createInitialRosterState } from "../catalog";
import {
  assignWorker,
  moveAssignment,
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

  it("allows adjacent shifts that only touch", () => {
    const generated = weekState();
    const nightId = templateInstanceId("shefela-2-sun-night", WEEK);
    const morningId = templateInstanceId("shefela-2-mon-morning", "2026-12-21");
    const first = assignWorker(generated, nightId, "worker-01", NOW);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = assignWorker(first.state, morningId, "worker-01", NOW);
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
});
