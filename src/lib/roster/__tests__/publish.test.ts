import { describe, expect, it } from "vitest";
import { createInitialRosterState } from "../catalog";
import { weekStaffing } from "../derived";
import {
  assignWorker,
  setWeekPublished,
  updateInstanceHeadcount,
  updateWorkerProfile,
} from "../ops";
import { normalizeRosterState } from "../storage";
import { generateWeek } from "../week";
import { GAD5_UNIT_ID } from "../constants";

const WEEK = "2026-12-20";
const NOW = "2026-12-20T08:00:00.000Z";

describe("publish, log, and staffing", () => {
  it("logs a local publish and keeps the week unpublished by default", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    expect(generated.publishedWeekIds).toEqual([]);
    const published = setWeekPublished(generated, WEEK, true, NOW);
    expect(published.ok).toBe(true);
    if (!published.ok) return;
    expect(published.state.publishedWeekIds).toEqual([WEEK]);
    expect(published.state.assignmentLog.at(-1)?.summary).toBe(
      "הסידור פורסם מקומית לשבוע זה",
    );
    const unpublished = setWeekPublished(published.state, WEEK, false, NOW);
    expect(unpublished.ok).toBe(true);
    if (!unpublished.ok) return;
    expect(unpublished.state.publishedWeekIds).toEqual([]);
  });

  it("counts required, assigned, shortage, and fill from the week", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const empty = weekStaffing(generated, WEEK);
    expect(empty.required).toBe(generated.instances.length);
    expect(empty.assigned).toBe(0);
    expect(empty.shortages).toBe(generated.instances.length);
    expect(empty.fillPercent).toBe(0);

    const assigned = assignWorker(
      generated,
      generated.instances[0].id,
      "worker-01",
      NOW,
    );
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    const staffed = weekStaffing(assigned.state, WEEK);
    expect(staffed.assigned).toBe(1);
    expect(staffed.shortages).toBe(generated.instances.length - 1);
    expect(assigned.state.assignmentLog).toHaveLength(1);
  });

  it("keeps manager-filled role and unit and adds Gad-5 Saturday to an older week", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const withoutSaturday = {
      ...generated,
      templates: generated.templates.filter(
        (template) =>
          !(template.unitId === GAD5_UNIT_ID && template.weekday === 6),
      ),
      instances: generated.instances.filter(
        (instance) =>
          !(instance.unitId === GAD5_UNIT_ID && instance.startDate === "2026-12-26"),
      ),
      workers: generated.workers.map((worker, index) =>
        index === 0 ? { ...worker, role: "סייר", unit: "שפלה 2" } : worker,
      ),
    };
    const normalized = normalizeRosterState(withoutSaturday);
    expect(normalized.workers[0]?.role).toBe("סייר");
    expect(normalized.workers[0]?.unit).toBe("שפלה 2");
    expect(
      normalized.instances.filter(
        (instance) =>
          instance.unitId === GAD5_UNIT_ID && instance.startDate === "2026-12-26",
      ),
    ).toHaveLength(3);
  });

  it("saves an empty role and unit without inventing values", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const saved = updateWorkerProfile(generated, "worker-01", {
      role: "  ",
      unit: "",
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.state.workers[0]?.role).toBe("");
    expect(saved.state.workers[0]?.unit).toBe("");
  });

  it("refuses a headcount below the assigned count", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const assigned = assignWorker(
      generated,
      generated.instances[0].id,
      "worker-01",
      NOW,
    );
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    const raised = updateInstanceHeadcount(assigned.state, generated.instances[0].id, 2, NOW);
    expect(raised.ok).toBe(true);
    if (!raised.ok) return;
    const second = assignWorker(raised.state, generated.instances[0].id, "worker-02", NOW);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    const lowered = updateInstanceHeadcount(second.state, generated.instances[0].id, 1, NOW);
    expect(lowered.ok).toBe(false);
    if (lowered.ok) return;
    expect(lowered.error).toBe("התקן נמוך ממספר המשובצים");
  });
});
