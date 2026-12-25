import { describe, expect, it } from "vitest";
import {
  answeredCount,
  currentSubmissionWindow,
  emptyCells,
  jerusalemLocalToUtc,
  jerusalemYmd,
} from "../availability-cycle";

describe("weekly availability cycle", () => {
  it("keeps Wednesday 10:00 on the Jerusalem clock in winter and summer", () => {
    const winter = jerusalemLocalToUtc("2026-12-30", 10, 0);
    expect(winter.toISOString()).toBe("2026-12-30T08:00:00.000Z");
    const summer = jerusalemLocalToUtc("2026-04-01", 10, 0);
    expect(summer.toISOString()).toBe("2026-04-01T07:00:00.000Z");
  });

  it("opens the following submission week on Thursday and locks employees at Wednesday 10:00", () => {
    const friday = currentSubmissionWindow(new Date("2026-12-25T10:00:00.000Z"));
    expect(jerusalemYmd(new Date("2026-12-25T10:00:00.000Z"))).toBe("2026-12-25");
    expect(friday.weekStart).toBe("2027-01-03");
    expect(friday.weekEnd).toBe("2027-01-09");
    expect(friday.deadlineAt).toBe("2026-12-30T08:00:00.000Z");
    expect(friday.open).toBe(true);
    expect(friday.employeeEditable).toBe(true);

    const beforeDeadline = currentSubmissionWindow(new Date("2026-12-30T07:59:00.000Z"));
    expect(beforeDeadline.weekStart).toBe("2027-01-03");
    expect(beforeDeadline.employeeEditable).toBe(true);

    const afterDeadline = currentSubmissionWindow(new Date("2026-12-30T08:00:00.000Z"));
    expect(afterDeadline.weekStart).toBe("2027-01-03");
    expect(afterDeadline.open).toBe(false);
    expect(afterDeadline.employeeEditable).toBe(false);

    const thursday = currentSubmissionWindow(new Date("2026-12-30T22:00:00.000Z"));
    expect(jerusalemYmd(new Date("2026-12-30T22:00:00.000Z"))).toBe("2026-12-31");
    expect(thursday.weekStart).toBe("2027-01-10");
    expect(thursday.deadlineAt).toBe("2027-01-06T08:00:00.000Z");
    expect(thursday.open).toBe(true);
  });

  it("does not treat an unset cell as unavailable", () => {
    const cells = emptyCells("2027-01-03");
    expect(cells).toHaveLength(21);
    expect(answeredCount(cells)).toBe(0);
    cells[0].status = "unavailable";
    expect(answeredCount(cells)).toBe(1);
    expect(cells[1].status).toBe("unset");
  });
});
