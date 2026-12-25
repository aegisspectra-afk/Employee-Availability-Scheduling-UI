"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ShiftType } from "@/lib/types";
import { getWeekId, shiftWeek } from "@/lib/week-utils";
import { deriveWeek } from "@/lib/roster/derived";
import {
  cancelSpecialShift,
  createSpecialShift,
  submitWorkerAvailability,
  updateSpecialShift,
  updateWorkerProfile,
} from "@/lib/roster/ops";
import {
  employeeIdForWorker,
  mergeLocalBoardExtras,
  rosterStateFromServer,
  type ServerScheduleBoard,
} from "@/lib/roster/server-board";
import { loadRosterState, saveRosterState } from "@/lib/roster/storage";
import type {
  AvailabilityCellRef,
  RosterState,
  SpecialDutyKind,
} from "@/lib/roster/types";
import type { DayStructure } from "@/lib/roster/structure";

async function readError(response: Response): Promise<string> {
  const data = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  return data?.error?.message ?? "הפעולה נכשלה.";
}

async function postJson(path: string, body: unknown): Promise<string | null> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) return readError(response);
  return null;
}

async function fetchWeek(weekStart: string): Promise<RosterState> {
  const response = await fetch(`/api/v1/schedule?weekStart=${weekStart}`);
  if (!response.ok) throw new Error(await readError(response));
  const board = (await response.json()) as ServerScheduleBoard;
  return mergeLocalBoardExtras(rosterStateFromServer(board), loadRosterState());
}

function persistLocalExtras(state: RosterState) {
  const local = loadRosterState();
  saveRosterState({
    ...local,
    workers: state.workers,
    specialShifts: state.specialShifts,
    availabilitySubmissions: state.availabilitySubmissions,
    assignmentLog: state.assignmentLog,
  });
}

export function useRoster() {
  const [state, setState] = useState<RosterState | null>(null);
  const [weekId, setWeekId] = useState<string | null>(null);
  const weekRef = useRef<string | null>(null);
  const stateRef = useRef<RosterState | null>(null);

  const remember = useCallback((next: RosterState, nextWeek: string) => {
    stateRef.current = next;
    weekRef.current = nextWeek;
    setState(next);
    setWeekId(nextWeek);
  }, []);

  const reload = useCallback(async (nextWeek?: string) => {
    const target = nextWeek ?? weekRef.current ?? getWeekId();
    const loaded = await fetchWeek(target);
    remember(loaded, target);
    return loaded;
  }, [remember]);

  useEffect(() => {
    const currentWeek = getWeekId();
    void reload(currentWeek).catch(() => {
      remember(mergeLocalBoardExtras(rosterStateFromServer({
        weekStart: currentWeek,
        units: [],
        shifts: [],
        assignments: [],
        employees: [],
      }), loadRosterState()), currentWeek);
    });
  }, [reload, remember]);

  useEffect(() => {
    const onFocus = () => {
      if (!document.hidden && weekRef.current) void reload(weekRef.current);
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [reload]);

  const openWeek = useCallback(
    async (nextWeekId: string) => {
      await reload(nextWeekId);
    },
    [reload],
  );

  const goToWeek = useCallback(
    (delta: number) => {
      if (!weekRef.current) return;
      void openWeek(shiftWeek(weekRef.current, delta));
    },
    [openWeek],
  );

  const goToCurrentWeek = useCallback(() => {
    void openWeek(getWeekId());
  }, [openWeek]);

  const mutate = useCallback(
    async (path: string, body: unknown) => {
      const error = await postJson(path, body);
      if (error) return error;
      await reload();
      return null;
    },
    [reload],
  );

  const applyTemplates = useCallback(async () => {
    if (!weekRef.current) return;
    await mutate("/api/v1/schedule/shift", { action: "apply-templates", weekStart: weekRef.current });
  }, [mutate]);

  const createShift = useCallback(
    async (input: {
      unitId: string;
      startDate: string;
      shiftType: ShiftType;
      startTime: string;
      endTime: string;
    }) => {
      if (!weekRef.current) return "השבוע אינו תקין";
      return mutate("/api/v1/schedule/shift", {
        action: "create",
        weekStart: weekRef.current,
        ...input,
      });
    },
    [mutate],
  );

  const addSameTypeShift = useCallback(
    async (unitId: string, startDate: string, shiftType: ShiftType) => {
      const current = stateRef.current;
      const source = current?.instances.find(
        (item) => item.unitId === unitId && item.startDate === startDate && item.shiftType === shiftType && !item.cancelled,
      );
      if (!source) return "אין משמרת מאותו סוג בתאריך זה";
      return createShift({
        unitId,
        startDate,
        shiftType,
        startTime: source.startTime,
        endTime: source.endTime,
      });
    },
    [createShift],
  );

  const editShift = useCallback(
    async (
      instanceId: string,
      patch: { shiftType: ShiftType; startTime: string; endTime: string },
    ) => mutate("/api/v1/schedule/shift", { action: "update", shiftId: instanceId, ...patch }),
    [mutate],
  );

  const applyStructure = useCallback(
    async (unitId: string, startDate: string, structure: DayStructure) =>
      mutate("/api/v1/schedule/structure", { unitId, date: startDate, structure }),
    [mutate],
  );

  const cancelShift = useCallback(
    async (instanceId: string) => mutate("/api/v1/schedule/cancel-shift", { shiftId: instanceId }),
    [mutate],
  );

  const tryAssign = useCallback(
    async (instanceId: string, workerId: string) =>
      mutate("/api/v1/schedule/assign", {
        shiftId: instanceId,
        employeeId: employeeIdForWorker(workerId),
      }),
    [mutate],
  );

  const tryRemove = useCallback(
    async (assignmentId: string) => mutate("/api/v1/schedule/unassign", { assignmentId }),
    [mutate],
  );

  const tryMove = useCallback(
    async (assignmentId: string, targetInstanceId: string) => {
      const current = stateRef.current;
      const assignment = current?.assignments.find((item) => item.id === assignmentId);
      if (!assignment) return "השיבוץ לא נמצא";
      const removed = await postJson("/api/v1/schedule/unassign", { assignmentId });
      if (removed) return removed;
      const assigned = await postJson("/api/v1/schedule/assign", {
        shiftId: targetInstanceId,
        employeeId: employeeIdForWorker(assignment.workerId),
      });
      if (assigned) {
        await postJson("/api/v1/schedule/assign", {
          shiftId: assignment.shiftInstanceId,
          employeeId: employeeIdForWorker(assignment.workerId),
        });
        await reload();
        return assigned;
      }
      await reload();
      return null;
    },
    [reload],
  );

  const tryReplace = useCallback(
    async (assignmentId: string, workerId: string) => {
      const current = stateRef.current;
      const assignment = current?.assignments.find((item) => item.id === assignmentId);
      if (!assignment) return "השיבוץ לא נמצא";
      const removed = await postJson("/api/v1/schedule/unassign", { assignmentId });
      if (removed) return removed;
      const assigned = await postJson("/api/v1/schedule/assign", {
        shiftId: assignment.shiftInstanceId,
        employeeId: employeeIdForWorker(workerId),
      });
      if (assigned) {
        await postJson("/api/v1/schedule/assign", {
          shiftId: assignment.shiftInstanceId,
          employeeId: employeeIdForWorker(assignment.workerId),
        });
        await reload();
        return assigned;
      }
      await reload();
      return null;
    },
    [reload],
  );

  const tryRelocate = useCallback(
    async (assignmentId: string, targetInstanceId: string, targetAssignmentId: string | null) => {
      if (!targetAssignmentId) return tryMove(assignmentId, targetInstanceId);
      const current = stateRef.current;
      const source = current?.assignments.find((item) => item.id === assignmentId);
      const target = current?.assignments.find((item) => item.id === targetAssignmentId);
      if (!source || !target) return "השיבוץ לא נמצא";
      const first = await postJson("/api/v1/schedule/unassign", { assignmentId: source.id });
      if (first) return first;
      const second = await postJson("/api/v1/schedule/unassign", { assignmentId: target.id });
      if (second) {
        await postJson("/api/v1/schedule/assign", {
          shiftId: source.shiftInstanceId,
          employeeId: employeeIdForWorker(source.workerId),
        });
        await reload();
        return second;
      }
      const placeSource = await postJson("/api/v1/schedule/assign", {
        shiftId: target.shiftInstanceId,
        employeeId: employeeIdForWorker(source.workerId),
      });
      const placeTarget = await postJson("/api/v1/schedule/assign", {
        shiftId: source.shiftInstanceId,
        employeeId: employeeIdForWorker(target.workerId),
      });
      await reload();
      return placeSource ?? placeTarget;
    },
    [reload, tryMove],
  );

  const changeHeadcount = useCallback(
    async (instanceId: string, requiredHeadcount: number) =>
      mutate("/api/v1/schedule/shift", {
        action: "headcount",
        shiftId: instanceId,
        requiredHeadcount,
      }),
    [mutate],
  );

  const resetWeek = useCallback(async () => {
    if (!weekRef.current) return "השבוע אינו תקין";
    return mutate("/api/v1/schedule/shift", { action: "reset", weekStart: weekRef.current });
  }, [mutate]);

  const publishWeek = useCallback(
    async (published: boolean) => {
      if (!weekRef.current) return "השבוע אינו תקין";
      if (!published) return "ביטול פרסום אינו זמין אחרי שהשבוע פורסם";
      return mutate("/api/v1/schedule/publish", { weekStart: weekRef.current });
    },
    [mutate],
  );

  const commitLocal = useCallback((updater: (latest: RosterState) => RosterState) => {
    const current = stateRef.current;
    if (!current || !weekRef.current) return current;
    const next = updater(current);
    persistLocalExtras(next);
    remember(mergeLocalBoardExtras(current, next), weekRef.current);
    return next;
  }, [remember]);

  const createSpecial = useCallback(
    (input: {
      kind: SpecialDutyKind;
      startDate: string;
      startTime: string;
      endTime: string;
    }) => {
      let resultError: string | null = null;
      commitLocal((latest) => {
        const result = createSpecialShift(latest, { ...input, nonce: `${Date.now()}` });
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commitLocal],
  );

  const editSpecial = useCallback(
    (shiftId: string, patch: { startTime: string; endTime: string }) => {
      let resultError: string | null = null;
      commitLocal((latest) => {
        const result = updateSpecialShift(latest, shiftId, patch);
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commitLocal],
  );

  const cancelSpecial = useCallback(
    (shiftId: string) => {
      let resultError: string | null = null;
      commitLocal((latest) => {
        const result = cancelSpecialShift(latest, shiftId);
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commitLocal],
  );

  const submitAvailability = useCallback(
    (workerId: string, available: AvailabilityCellRef[]) => {
      if (!weekRef.current) return "השבוע אינו תקין";
      let resultError: string | null = null;
      commitLocal((latest) => {
        const result = submitWorkerAvailability(latest, {
          workerId,
          weekId: weekRef.current!,
          available,
        });
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commitLocal],
  );

  const saveWorkerProfile = useCallback(
    (workerId: string, patch: { role: string; unit: string }) => {
      let resultError: string | null = null;
      commitLocal((latest) => {
        const result = updateWorkerProfile(latest, workerId, patch);
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commitLocal],
  );

  const derived = useMemo(
    () => (state && weekId ? deriveWeek(state, weekId) : null),
    [state, weekId],
  );

  return {
    isHydrated: state !== null && weekId !== null,
    state,
    weekId,
    derived,
    goToWeek,
    goToCurrentWeek,
    applyTemplates,
    createShift,
    addSameTypeShift,
    editShift,
    cancelShift,
    applyStructure,
    createSpecial,
    editSpecial,
    cancelSpecial,
    resetWeek,
    submitAvailability,
    tryAssign,
    tryMove,
    tryRelocate,
    tryRemove,
    tryReplace,
    changeHeadcount,
    saveWorkerProfile,
    publishWeek,
  };
}
