import { describe, expect, it } from "vitest";
import { STORAGE_KEY } from "../../constants";
import { createInitialRosterState } from "../catalog";
import { ROSTER_STORAGE_KEY } from "../constants";
import {
  AVAILABILITY_COLUMNS,
  availabilityMarkForCell,
} from "../availability";
import { assignWorker, submitWorkerAvailability, updateInstanceTimes } from "../ops";
import { normalizeRosterState } from "../storage";
import { generateWeek, templateInstanceId } from "../week";
import { seedWorkers } from "../workers";

const WEEK = "2026-12-20";
const NOW = "2026-12-20T08:00:00.000Z";

describe("delivered worker list", () => {
  it("loads exactly 44 trimmed names and no assignments", () => {
    const workers = seedWorkers();
    expect(workers).toHaveLength(44);
    expect(new Set(workers.map((worker) => worker.displayName)).size).toBe(44);
    expect(workers[3].displayName).toBe("אדם אבו נאצר");
    expect(workers[16].displayName).toBe('יובל לוי - קב"ט');
    expect(workers.some((worker) => "phone" in worker)).toBe(false);
    expect(workers.every((worker) => worker.role === "" && worker.unit === "")).toBe(
      true,
    );
    expect(workers.some((worker) => "employmentScope" in worker)).toBe(false);
    expect(createInitialRosterState().assignments).toEqual([]);
    expect(createInitialRosterState().availabilitySubmissions).toEqual([]);
  });

  it("adds the worker list to an older save without wiping a shift edit", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const edited = updateInstanceTimes(
      generated,
      templateInstanceId("shefela-2-sun-morning", WEEK),
      { shiftType: "morning", startTime: "06:00", endTime: "14:00" },
      NOW,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;

    const legacy = {
      ...edited.state,
      workers: [],
      assignments: [],
    };
    delete (legacy as { availabilitySubmissions?: unknown }).availabilitySubmissions;
    const normalized = normalizeRosterState(legacy);
    const morning = normalized.instances.find(
      (instance) => instance.id === templateInstanceId("shefela-2-sun-morning", WEEK),
    );
    expect(normalized.workers).toHaveLength(44);
    expect(morning?.startTime).toBe("06:00");
    expect(morning?.endTime).toBe("14:00");
    expect(normalized.assignments).toEqual([]);
    expect(normalized.availabilitySubmissions).toEqual([]);
    expect(ROSTER_STORAGE_KEY).toBe("g1-roster-v1");
    expect(STORAGE_KEY).toBe("g1-availability-v1");
  });

  it("starts every worker with an empty availability grid", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    expect(AVAILABILITY_COLUMNS.map((column) => column.label)).toEqual([
      "ראשון",
      "שני",
      "שלישי",
      "רביעי",
      "חמישי",
      "שישי",
      "שבת",
    ]);
    for (const worker of generated.workers) {
      for (const column of AVAILABILITY_COLUMNS) {
        for (const shift of ["morning", "afternoon", "night"] as const) {
          expect(
            availabilityMarkForCell(generated, worker.id, WEEK, column.day, shift),
          ).toBe("empty");
        }
      }
    }
  });

  it("stores a submission without assigning the worker", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const worker = generated.workers[0];
    const submitted = submitWorkerAvailability(
      generated,
      {
        workerId: worker.id,
        weekId: WEEK,
        available: [{ day: 0, shift: "morning" }],
      },
      NOW,
    );
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;
    expect(submitted.state.assignments).toEqual([]);
    expect(
      availabilityMarkForCell(submitted.state, worker.id, WEEK, 0, "morning"),
    ).toBe("submitted-not-assigned");
    expect(
      availabilityMarkForCell(submitted.state, worker.id, WEEK, 6, "night"),
    ).toBe("empty");
    const assigned = assignWorker(
      submitted.state,
      submitted.state.instances[0].id,
      worker.id,
      NOW,
    );
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    expect(assigned.state.assignments).toHaveLength(1);
  });

  it("keeps a manager assignment when an older save is normalized", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const assigned = assignWorker(
      generated,
      generated.instances[0].id,
      generated.workers[0].id,
      NOW,
    );
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    const normalized = normalizeRosterState(assigned.state);
    expect(normalized.assignments).toEqual(assigned.state.assignments);
  });
});
