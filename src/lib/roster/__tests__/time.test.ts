import { describe, expect, it } from "vitest";
import {
  crossesMidnight,
  instanceDurationHours,
  instanceInterval,
  intervalsOverlap,
} from "../time";

describe("overnight duration", () => {
  it("counts 21:00–05:00 as 8 hours across midnight", () => {
    expect(crossesMidnight("21:00", "05:00")).toBe(true);
    expect(
      instanceDurationHours({
        startDate: "2026-12-20",
        startTime: "21:00",
        endTime: "05:00",
      }),
    ).toBe(8);
  });

  it("counts 19:30–03:30 as 8 hours across midnight", () => {
    expect(
      instanceDurationHours({
        startDate: "2026-12-23",
        startTime: "19:30",
        endTime: "03:30",
      }),
    ).toBe(8);
  });

  it("counts 18:00–02:00 as 8 hours across midnight", () => {
    expect(
      instanceDurationHours({
        startDate: "2026-12-25",
        startTime: "18:00",
        endTime: "02:00",
      }),
    ).toBe(8);
  });

  it("counts 23:00–07:00 Saturday into Sunday as 8 hours", () => {
    const interval = instanceInterval("2026-12-26", "23:00", "07:00");
    expect(interval.end - interval.start).toBe(8 * 60);
  });

  it("does not treat 02:00–10:00 as overnight", () => {
    expect(crossesMidnight("02:00", "10:00")).toBe(false);
    expect(
      instanceDurationHours({
        startDate: "2026-12-21",
        startTime: "02:00",
        endTime: "10:00",
      }),
    ).toBe(8);
  });

  it("uses actual clocks rather than assuming every shift is 8 hours", () => {
    expect(
      instanceDurationHours({
        startDate: "2026-12-22",
        startTime: "11:30",
        endTime: "15:00",
      }),
    ).toBe(3.5);
  });
});

describe("overlaps across midnight", () => {
  it("detects Sunday night overlapping Monday morning", () => {
    const night = instanceInterval("2026-12-20", "21:00", "05:00");
    const morning = instanceInterval("2026-12-21", "02:00", "10:00");
    expect(intervalsOverlap(night, morning)).toBe(true);
  });

  it("does not treat touching endpoints as overlap", () => {
    const night = instanceInterval("2026-12-20", "21:00", "05:00");
    const morning = instanceInterval("2026-12-21", "05:00", "13:00");
    expect(intervalsOverlap(night, morning)).toBe(false);
  });

  it("detects Saturday night overlapping Sunday morning of the next week", () => {
    const saturdayNight = instanceInterval("2026-12-26", "23:00", "07:00");
    const sundayMorning = instanceInterval("2026-12-27", "05:00", "13:00");
    expect(intervalsOverlap(saturdayNight, sundayMorning)).toBe(true);
  });

  it("detects previous-week Saturday night overlapping current Sunday morning", () => {
    const previousSaturdayNight = instanceInterval("2026-12-19", "21:00", "05:00");
    const sundayMorning = instanceInterval("2026-12-20", "02:00", "10:00");
    expect(intervalsOverlap(previousSaturdayNight, sundayMorning)).toBe(true);
  });

  it("does not overlap non-touching same-day shifts", () => {
    const afternoon = instanceInterval("2026-12-22", "15:00", "23:00");
    const morning = instanceInterval("2026-12-22", "07:00", "15:00");
    expect(intervalsOverlap(afternoon, morning)).toBe(false);
  });
});
