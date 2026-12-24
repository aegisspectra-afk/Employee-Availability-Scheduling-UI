import { describe, expect, it } from "vitest";
import { createInitialRosterState } from "../catalog";
import { doubleBookings, plannedHoursForWorker } from "../derived";
import { generateWeek, templateInstanceId } from "../week";
import { assignWorker } from "../ops";
import { WORKERS_PENDING_MESSAGE } from "../constants";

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

describe("assignment stays blocked without a worker list", () => {
  it("refuses assignment while workers are empty", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const result = assignWorker(
      generated,
      generated.instances[0].id,
      "invented-worker",
      NOW,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe(WORKERS_PENDING_MESSAGE);
    expect(generated.workers).toEqual([]);
  });

  it("reports zero planned hours when no workers exist", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    expect(generated.workers).toHaveLength(0);
    expect(plannedHoursForWorker(generated, "anyone", WEEK)).toEqual({
      workerId: "anyone",
      hours: 0,
      shiftCount: 0,
    });
  });
});
