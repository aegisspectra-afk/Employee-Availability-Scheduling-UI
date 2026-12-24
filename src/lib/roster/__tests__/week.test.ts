import { describe, expect, it } from "vitest";
import { STORAGE_KEY } from "../../constants";
import { createInitialRosterState, seedTemplates } from "../catalog";
import { GAD5_UNIT_ID, ROSTER_STORAGE_KEY } from "../constants";
import { shortagesForWeek, undefinedHoursSlots } from "../derived";
import { cancelInstance, updateInstanceTimes } from "../ops";
import {
  applyTemplatesToGeneratedWeek,
  generateWeek,
  templateInstanceId,
} from "../week";

const WEEK = "2026-12-20";
const NOW = "2026-12-20T08:00:00.000Z";

describe("seed catalog", () => {
  it("seeds nine units, approved templates, the delivered workers, and no assignments", () => {
    const state = createInitialRosterState();
    expect(state.units).toHaveLength(9);
    expect(state.workers).toHaveLength(44);
    expect(state.workers.map((worker) => worker.displayName)).toContain('יובל לוי - קב"ט');
    expect(state.workers.every((worker) => worker.displayName === worker.displayName.trim())).toBe(
      true,
    );
    expect(state.assignments).toEqual([]);
    expect(state.instances).toEqual([]);
    expect(state.templates.every((template) => template.requiredHeadcount === 1)).toBe(
      true,
    );
    expect(
      state.templates
        .filter(
          (template) => template.unitId === GAD5_UNIT_ID && template.weekday === 6,
        )
        .map((template) => `${template.shiftType}:${template.startTime}-${template.endTime}`)
        .sort(),
    ).toEqual([
      "afternoon:11:30-19:30",
      "morning:03:30-11:30",
      "night:19:30-03:30",
    ]);
    expect(
      state.templates.filter((template) => template.unitId === "shefela-3" && template.shiftType === "morning"),
    ).toHaveLength(0);
  });

  it("seeds only the supplied hours for every unit and weekday", () => {
    const templates = seedTemplates();
    const hours = (unitId: string, weekday: number) =>
      templates
        .filter((template) => template.unitId === unitId && template.weekday === weekday)
        .map((template) => `${template.shiftType}:${template.startTime}-${template.endTime}`)
        .sort();

    const standard = [
      "afternoon:13:00-21:00",
      "morning:05:00-13:00",
      "night:21:00-05:00",
    ];
    const shefela3 = ["afternoon:15:00-23:00", "night:23:00-07:00"];
    const south = [
      "afternoon:15:00-23:00",
      "morning:07:00-15:00",
      "night:23:00-07:00",
    ];
    const gadLate = [
      "afternoon:18:00-02:00",
      "morning:10:00-18:00",
      "night:02:00-10:00",
    ];

    for (const weekday of [0, 1, 2, 3, 4, 5, 6]) {
      expect(hours("shefela-2", weekday)).toEqual(standard);
      expect(hours("tel-baruch-north", weekday)).toEqual(standard);
      expect(hours("gad-1", weekday)).toEqual(standard);
      expect(hours("gad-4", weekday)).toEqual(standard);
      expect(hours("shefela-3", weekday)).toEqual(shefela3);
      expect(hours("tel-baruch-south", weekday)).toEqual(south);
      expect(hours("gad-3", weekday)).toEqual(gadLate);
      expect(hours("gad-6", weekday)).toEqual(gadLate);
    }

    for (const weekday of [0, 1, 2, 3, 4]) {
      expect(hours(GAD5_UNIT_ID, weekday)).toEqual(["night:19:30-03:30"]);
    }
    expect(hours(GAD5_UNIT_ID, 5)).toEqual([
      "afternoon:11:30-19:30",
      "night:19:30-03:30",
    ]);
    expect(hours(GAD5_UNIT_ID, 6)).toEqual([
      "afternoon:11:30-19:30",
      "morning:03:30-11:30",
      "night:19:30-03:30",
    ]);
  });

  it("keeps roster storage separate from the availability key", () => {
    expect(ROSTER_STORAGE_KEY).toBe("g1-roster-v1");
    expect(STORAGE_KEY).toBe("g1-availability-v1");
    expect(ROSTER_STORAGE_KEY).not.toBe(STORAGE_KEY);
  });
});

describe("idempotent week generation", () => {
  it("creates empty instances from active templates", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    expect(generated.generatedWeekIds).toEqual([WEEK]);
    expect(generated.assignments).toEqual([]);
    expect(generated.instances.length).toBe(seedTemplates().length);
    expect(generated.instances.every((instance) => instance.weekId === WEEK)).toBe(
      true,
    );
    expect(
      generated.instances
        .filter(
          (instance) =>
            instance.unitId === GAD5_UNIT_ID && instance.startDate === "2026-12-26",
        )
        .map((instance) => `${instance.shiftType}:${instance.startTime}-${instance.endTime}`)
        .sort(),
    ).toEqual([
      "afternoon:11:30-19:30",
      "morning:03:30-11:30",
      "night:19:30-03:30",
    ]);
  });

  it("does not duplicate instances when the same week is generated again", () => {
    const first = generateWeek(createInitialRosterState(), WEEK, NOW);
    const second = generateWeek(first, WEEK, "2026-12-21T08:00:00.000Z");
    expect(second).toBe(first);
    expect(second.instances).toHaveLength(first.instances.length);
    expect(new Set(second.instances.map((instance) => instance.id)).size).toBe(
      first.instances.length,
    );
  });

  it("does not restore a cancelled template instance on reopen", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const targetId = templateInstanceId("shefela-2-sun-morning", WEEK);
    const cancelled = cancelInstance(generated, targetId, NOW);
    expect(cancelled.ok).toBe(true);
    if (!cancelled.ok) return;

    const reopened = generateWeek(cancelled.state, WEEK, NOW);
    const target = reopened.instances.find((instance) => instance.id === targetId);
    expect(target?.cancelled).toBe(true);
    expect(
      reopened.instances.filter((instance) => instance.id === targetId),
    ).toHaveLength(1);
  });

  it("does not silently apply a later template change to a built week", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const withNewTemplate = {
      ...generated,
      templates: [
        ...generated.templates,
        {
          id: "gad-5-sat-extra",
          unitId: GAD5_UNIT_ID,
          weekday: 6,
          shiftType: "night" as const,
          startTime: "20:00",
          endTime: "04:00",
          requiredHeadcount: 1,
          active: true,
          updatedAt: NOW,
        },
      ],
    };

    const silent = generateWeek(withNewTemplate, WEEK, NOW);
    expect(
      silent.instances.some((instance) => instance.id === "gad-5-sat-extra@2026-12-26"),
    ).toBe(false);

    const applied = applyTemplatesToGeneratedWeek(withNewTemplate, WEEK, NOW);
    expect(
      applied.instances.some((instance) => instance.id === "gad-5-sat-extra@2026-12-26"),
    ).toBe(true);
  });

  it("edits instance hours without changing the template", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const targetId = templateInstanceId("shefela-2-sun-morning", WEEK);
    const edited = updateInstanceTimes(
      generated,
      targetId,
      { shiftType: "morning", startTime: "06:00", endTime: "14:00" },
      NOW,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;

    const instance = edited.state.instances.find((item) => item.id === targetId);
    const template = edited.state.templates.find(
      (item) => item.id === "shefela-2-sun-morning",
    );
    expect(instance?.startTime).toBe("06:00");
    expect(instance?.endTime).toBe("14:00");
    expect(template?.startTime).toBe("05:00");
    expect(template?.endTime).toBe("13:00");
  });
});

describe("headcount shortage", () => {
  it("treats every unassigned generated instance as a shortage of 1", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const shortages = shortagesForWeek(generated, WEEK);
    expect(shortages).toHaveLength(generated.instances.length);
    expect(shortages.every((item) => item.assigned === 0 && item.required === 1)).toBe(
      true,
    );
  });

  it("clears shortage only when the required headcount is assigned", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const target = generated.instances[0];
    const staffed = {
      ...generated,
      assignments: [
        {
          id: "asg-1",
          shiftInstanceId: target.id,
          workerId: "worker-real",
          assignedAt: NOW,
        },
      ],
    };
    const shortages = shortagesForWeek(staffed, WEEK);
    expect(shortages.some((item) => item.instanceId === target.id)).toBe(false);
    expect(shortages).toHaveLength(generated.instances.length - 1);
  });

  it("does not mark Gad-5 Saturday hours as undefined", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    expect(undefinedHoursSlots(generated, WEEK)).toEqual([]);
  });
});
