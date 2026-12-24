import { describe, expect, it } from "vitest";
import { createInitialRosterState } from "../catalog";
import { doubleBookings, plannedHoursForWorker } from "../derived";
import { generateWeek, templateInstanceId } from "../week";
import { ASSIGNMENT_UNUSED_MESSAGE } from "../constants";
import { assignWorker } from "../ops";

const WEEK = "2026-12-20";
const NOW = "2026-12-20T08:00:00.000Z";

describe("double booking across midnight", () => {
  it("flags the same worker on overlapping overnight and morning shifts", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const nightId = templateInstanceId("shefela-2-sun-night", WEEK);
    const morningId = templateInstanceId("gad-3-mon-night", "2026-12-21");
    const state = {
      ...generated,
      assignments: [
        {
          id: "a1",
          shiftInstanceId: nightId,
          workerId: "w1",
          assignedAt: NOW,
        },
        {
          id: "a2",
          shiftInstanceId: morningId,
          workerId: "w1",
          assignedAt: NOW,
        },
      ],
    };

    const bookings = doubleBookings(state);
    expect(bookings).toHaveLength(1);
    expect(bookings[0].workerId).toBe("w1");
  });

  it("does not flag adjacent non-overlapping shifts", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const nightId = templateInstanceId("shefela-2-sun-night", WEEK);
    const morningId = templateInstanceId("shefela-2-mon-morning", "2026-12-21");
    const state = {
      ...generated,
      assignments: [
        {
          id: "a1",
          shiftInstanceId: nightId,
          workerId: "w1",
          assignedAt: NOW,
        },
        {
          id: "a2",
          shiftInstanceId: morningId,
          workerId: "w1",
          assignedAt: NOW,
        },
      ],
    };
    expect(doubleBookings(state)).toHaveLength(0);
  });
});

describe("assignment stays unused", () => {
  it("refuses assignment and leaves every slot empty", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const worker = generated.workers[0];
    const result = assignWorker(
      generated,
      generated.instances[0].id,
      worker.id,
      NOW,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe(ASSIGNMENT_UNUSED_MESSAGE);
    expect(generated.assignments).toEqual([]);
    expect(plannedHoursForWorker(generated, worker.id, WEEK)).toEqual({
      workerId: worker.id,
      hours: 0,
      shiftCount: 0,
    });
  });
});
