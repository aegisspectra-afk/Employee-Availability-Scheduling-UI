import { describe, expect, it } from "vitest";
import { STORAGE_KEY } from "../../constants";
import { createInitialRosterState } from "../catalog";
import { ROSTER_STORAGE_KEY } from "../constants";
import { shortagesForWeek } from "../derived";
import {
  cancelSpecialShift,
  createSpecialShift,
  resetWeekToTemplates,
  updateInstanceTimes,
} from "../ops";
import { normalizeRosterState } from "../storage";
import { generateWeek, templateInstanceId } from "../week";
import type { RosterState } from "../types";

const WEEK = "2026-12-20";
const NOW = "2026-12-20T08:00:00.000Z";

describe("special area and reset", () => {
  it("starts with no special shifts and does not seed hours", () => {
    const state = createInitialRosterState();
    expect(state.specialShifts).toEqual([]);
    expect(state.workers).toHaveLength(44);
    expect(state.assignments).toEqual([]);
  });

  it("rejects a special shift that is missing explicit hours", () => {
    const state = generateWeek(createInitialRosterState(), WEEK, NOW);
    const missing = createSpecialShift(
      state,
      {
        kind: "training",
        startDate: "2026-12-21",
        startTime: "",
        endTime: "",
        nonce: "1",
      },
      NOW,
    );
    expect(missing.ok).toBe(false);
    expect(state.specialShifts).toEqual([]);
  });

  it("stores a special shift only after the user supplies date and hours", () => {
    const state = generateWeek(createInitialRosterState(), WEEK, NOW);
    const created = createSpecialShift(
      state,
      {
        kind: "ranges",
        startDate: "2026-12-22",
        startTime: "08:00",
        endTime: "12:00",
        nonce: "2",
      },
      NOW,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.state.specialShifts).toHaveLength(1);
    expect(created.state.specialShifts[0]).toMatchObject({
      kind: "ranges",
      startDate: "2026-12-22",
      startTime: "08:00",
      endTime: "12:00",
    });
    expect(shortagesForWeek(created.state, WEEK)).toHaveLength(
      shortagesForWeek(state, WEEK).length,
    );
  });

  it("loads an older roster save that has no special-shift list", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const legacy = { ...generated } as RosterState;
    delete (legacy as { specialShifts?: unknown }).specialShifts;
    const normalized = normalizeRosterState(legacy);
    expect(normalized.specialShifts).toEqual([]);
    expect(normalized.instances).toHaveLength(generated.instances.length);
    expect(ROSTER_STORAGE_KEY).not.toBe(STORAGE_KEY);
  });

  it("resets the selected week to templates and clears that week's special shifts", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const edited = updateInstanceTimes(
      generated,
      templateInstanceId("shefela-2-sun-morning", WEEK),
      { shiftType: "morning", startTime: "06:00", endTime: "14:00" },
      NOW,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;

    const withSpecial = createSpecialShift(
      edited.state,
      {
        kind: "overlaps",
        startDate: "2026-12-20",
        startTime: "10:00",
        endTime: "11:00",
        nonce: "3",
      },
      NOW,
    );
    expect(withSpecial.ok).toBe(true);
    if (!withSpecial.ok) return;

    const reset = resetWeekToTemplates(withSpecial.state, WEEK, NOW);
    const morning = reset.instances.find(
      (instance) => instance.id === templateInstanceId("shefela-2-sun-morning", WEEK),
    );
    expect(morning?.startTime).toBe("05:00");
    expect(morning?.endTime).toBe("13:00");
    expect(morning?.cancelled).toBe(false);
    expect(reset.specialShifts).toEqual([]);
    expect(reset.assignments).toEqual([]);
    expect(reset.workers).toHaveLength(44);
    expect(reset.assignments).toEqual([]);
  });

  it("cancels a special shift without touching patrol instances", () => {
    const generated = generateWeek(createInitialRosterState(), WEEK, NOW);
    const created = createSpecialShift(
      generated,
      {
        kind: "training",
        startDate: "2026-12-23",
        startTime: "09:00",
        endTime: "11:00",
        nonce: "4",
      },
      NOW,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const cancelled = cancelSpecialShift(created.state, created.state.specialShifts[0].id, NOW);
    expect(cancelled.ok).toBe(true);
    if (!cancelled.ok) return;
    expect(cancelled.state.specialShifts[0].cancelled).toBe(true);
    expect(cancelled.state.instances).toHaveLength(generated.instances.length);
  });
});
