"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { PersistedState } from "@/lib/types";
import { STORAGE_KEY } from "@/lib/constants";
import { loadState, saveState } from "@/lib/storage";
import { getWeekId, isPastWeek, shiftWeek } from "@/lib/week-utils";
import { createInitialScheduling } from "@/lib/scheduling/demo-data";
import {
  evaluateCandidates,
  evaluateExistingAssignment,
  tryAssign,
  type ChangeNotice,
} from "@/lib/scheduling/service";
import type {
  FitResult,
  ShiftSlot,
} from "@/lib/scheduling/types";

export type ConfirmResult =
  | { ok: true; notice: ChangeNotice }
  | { ok: false; error: string };

/**
 * G1 SmartShift state. Reads the SAME persisted store as the availability
 * form (so availability changes show up here) and only ever writes the
 * `scheduling` slice — merged on top of the latest stored state.
 */
export function useSchedule() {
  const [state, setState] = useState<PersistedState | null>(null);
  const [weekId, setWeekId] = useState<string | null>(null);

  // localStorage is only readable after mount (SSR-safe hydration).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(loadState());
    setWeekId(getWeekId());
  }, []);

  // Stay in sync with the availability form (other tab / returning to tab).
  useEffect(() => {
    const reload = () => setState(loadState());
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === STORAGE_KEY) reload();
    };
    const onVisibility = () => {
      if (!document.hidden) reload();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", reload);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const commit = useCallback(
    (updater: (latest: PersistedState) => PersistedState) => {
      const next = updater(loadState());
      saveState(next);
      setState(next);
    },
    [],
  );

  const goToWeek = useCallback((delta: number) => {
    setWeekId((prev) => (prev ? shiftWeek(prev, delta) : prev));
  }, []);

  const goToCurrentWeek = useCallback(() => setWeekId(getWeekId()), []);

  const confirmAssignment = useCallback(
    (
      slot: ShiftSlot,
      employeeId: string | null,
      approved: boolean,
    ): ConfirmResult => {
      const latest = loadState();
      const result = tryAssign(latest, slot, employeeId, { approved });
      if (!result.ok) return result;

      const next: PersistedState = {
        ...latest,
        scheduling: { ...latest.scheduling, assignments: result.assignments },
      };
      saveState(next);
      setState(next);
      return { ok: true, notice: result.notice };
    },
    [],
  );

  /** Restores the seeded demo schedule (availability form data is kept). */
  const resetSchedule = useCallback(() => {
    commit((latest) => ({
      ...latest,
      scheduling: createInitialScheduling(getWeekId()),
    }));
    setWeekId(getWeekId());
  }, [commit]);

  const weekClosed = useMemo(
    () => (weekId ? isPastWeek(weekId) : false),
    [weekId],
  );

  const getCandidates = useCallback(
    (slot: ShiftSlot) => (state ? evaluateCandidates(state, slot) : []),
    [state],
  );

  const getAssignmentFit = useCallback(
    (assignmentId: string): FitResult | null => {
      if (!state) return null;
      const assignment = state.scheduling.assignments.find(
        (a) => a.id === assignmentId,
      );
      return assignment ? evaluateExistingAssignment(state, assignment) : null;
    },
    [state],
  );

  return {
    isHydrated: state !== null && weekId !== null,
    state,
    weekId,
    weekClosed,
    goToWeek,
    goToCurrentWeek,
    openWeek: setWeekId,
    confirmAssignment,
    resetSchedule,
    getCandidates,
    getAssignmentFit,
  };
}
