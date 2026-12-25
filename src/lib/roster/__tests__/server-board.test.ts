import { describe, expect, it } from "vitest";
import { employeeIdForWorker, rosterStateFromServer, workerIdForEmployee } from "../server-board";

describe("server schedule board", () => {
  it("maps saved assignments onto the operational board workers", () => {
    const state = rosterStateFromServer({
      weekStart: "2026-12-20",
      units: [{ id: "shefela-2", nameHe: "שפלה 2" }],
      shifts: [
        {
          id: "shefela-2-sun-morning@2026-12-20",
          unitId: "shefela-2",
          weekStart: "2026-12-20",
          startDate: "2026-12-20",
          shiftType: "morning",
          startTime: "05:00",
          endTime: "13:00",
          requiredHeadcount: 1,
          cancelled: false,
          published: true,
        },
      ],
      assignments: [
        {
          id: "asg-1",
          shiftId: "shefela-2-sun-morning@2026-12-20",
          employeeId: "emp-01",
          state: "published",
        },
      ],
      employees: [{ id: "emp-01", fullName: "אבי אביב" }],
      versions: [{ weekStart: "2026-12-20" }],
    });

    expect(workerIdForEmployee("emp-01")).toBe("worker-01");
    expect(employeeIdForWorker("worker-01")).toBe("emp-01");
    expect(state.assignments).toEqual([
      expect.objectContaining({
        id: "asg-1",
        shiftInstanceId: "shefela-2-sun-morning@2026-12-20",
        workerId: "worker-01",
      }),
    ]);
    expect(state.workers[0]?.displayName).toBe("אבי אביב");
    expect(state.publishedWeekIds).toEqual(["2026-12-20"]);
    expect(state.instances[0]?.startTime).toBe("05:00");
  });
});
