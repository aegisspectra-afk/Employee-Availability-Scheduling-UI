"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ShiftType } from "@/lib/types";
import { getWeekId, shiftWeek } from "@/lib/week-utils";
import { ROSTER_STORAGE_KEY } from "@/lib/roster/constants";
import { deriveWeek } from "@/lib/roster/derived";
import {
  assignWorker,
  applyDayStructure,
  cancelInstance,
  cancelSpecialShift,
  addShiftOfType,
  createManualInstance,
  createSpecialShift,
  moveAssignment,
  relocateAssignment,
  removeAssignment,
  replaceAssignment,
  resetWeekToTemplates,
  setWeekPublished,
  updateInstanceHeadcount,
  updateInstanceTimes,
  submitWorkerAvailability,
  updateSpecialShift,
  updateWorkerProfile,
} from "@/lib/roster/ops";
import { loadRosterState, saveRosterState } from "@/lib/roster/storage";
import { applyTemplatesToGeneratedWeek, generateWeek } from "@/lib/roster/week";
import type {
  AvailabilityCellRef,
  RosterState,
  SpecialDutyKind,
} from "@/lib/roster/types";
import type { DayStructure } from "@/lib/roster/structure";

function persist(next: RosterState): RosterState {
  saveRosterState(next);
  return next;
}

export function useRoster() {
  const [state, setState] = useState<RosterState | null>(null);
  const [weekId, setWeekId] = useState<string | null>(null);

  useEffect(() => {
    const currentWeek = getWeekId();
    const loaded = persist(generateWeek(loadRosterState(), currentWeek));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(loaded);
    setWeekId(currentWeek);
  }, []);

  useEffect(() => {
    const reload = () => {
      setState(() => {
        const loaded = loadRosterState();
        if (!weekId) return loaded;
        const generated = generateWeek(loaded, weekId);
        saveRosterState(generated);
        return generated;
      });
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === ROSTER_STORAGE_KEY) reload();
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
  }, [weekId]);

  const commit = useCallback((updater: (latest: RosterState) => RosterState) => {
    const next = persist(updater(loadRosterState()));
    setState(next);
    return next;
  }, []);

  const openWeek = useCallback((nextWeekId: string) => {
    commit((latest) => generateWeek(latest, nextWeekId));
    setWeekId(nextWeekId);
  }, [commit]);

  const goToWeek = useCallback(
    (delta: number) => {
      if (!weekId) return;
      openWeek(shiftWeek(weekId, delta));
    },
    [openWeek, weekId],
  );

  const goToCurrentWeek = useCallback(() => {
    openWeek(getWeekId());
  }, [openWeek]);

  const applyTemplates = useCallback(() => {
    if (!weekId) return;
    commit((latest) => applyTemplatesToGeneratedWeek(latest, weekId));
  }, [commit, weekId]);

  const createShift = useCallback(
    (input: {
      unitId: string;
      startDate: string;
      shiftType: ShiftType;
      startTime: string;
      endTime: string;
    }) => {
      let resultError: string | null = null;
      commit((latest) => {
        const withWeek = generateWeek(latest, weekIdFor(input.startDate, weekId));
        const result = createManualInstance(withWeek, {
          ...input,
          nonce: `${Date.now()}`,
        });
        if (!result.ok) {
          resultError = result.error;
          return withWeek;
        }
        return result.state;
      });
      return resultError;
    },
    [commit, weekId],
  );

  const addSameTypeShift = useCallback(
    (unitId: string, startDate: string, shiftType: ShiftType) => {
      let resultError: string | null = null;
      commit((latest) => {
        const withWeek = generateWeek(latest, weekIdFor(startDate, weekId));
        const result = addShiftOfType(withWeek, unitId, startDate, shiftType);
        if (!result.ok) {
          resultError = result.error;
          return withWeek;
        }
        return result.state;
      });
      return resultError;
    },
    [commit, weekId],
  );

  const editShift = useCallback(
    (
      instanceId: string,
      patch: { shiftType: ShiftType; startTime: string; endTime: string },
    ) => {
      let resultError: string | null = null;
      commit((latest) => {
        const result = updateInstanceTimes(latest, instanceId, patch);
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commit],
  );

  const applyStructure = useCallback(
    (unitId: string, startDate: string, structure: DayStructure) => {
      let resultError: string | null = null;
      commit((latest) => {
        const result = applyDayStructure(latest, unitId, startDate, structure);
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commit],
  );

  const cancelShift = useCallback(
    (instanceId: string) => {
      let resultError: string | null = null;
      commit((latest) => {
        const result = cancelInstance(latest, instanceId);
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commit],
  );

  const tryAssign = useCallback(
    (instanceId: string, workerId: string) => {
      const latest = loadRosterState();
      const result = assignWorker(latest, instanceId, workerId);
      if (!result.ok) return result.error;
      if (!saveRosterState(result.state)) return "השמירה המקומית נכשלה";
      setState(result.state);
      return null;
    },
    [],
  );

  const tryMove = useCallback((assignmentId: string, targetInstanceId: string) => {
    const latest = loadRosterState();
    const result = moveAssignment(latest, assignmentId, targetInstanceId);
    if (!result.ok) return result.error;
    if (!saveRosterState(result.state)) return "השמירה המקומית נכשלה";
    setState(result.state);
    return null;
  }, []);

  const createSpecial = useCallback(
    (input: {
      kind: SpecialDutyKind;
      startDate: string;
      startTime: string;
      endTime: string;
    }) => {
      let resultError: string | null = null;
      commit((latest) => {
        const result = createSpecialShift(latest, {
          ...input,
          nonce: `${Date.now()}`,
        });
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commit],
  );

  const editSpecial = useCallback(
    (shiftId: string, patch: { startTime: string; endTime: string }) => {
      let resultError: string | null = null;
      commit((latest) => {
        const result = updateSpecialShift(latest, shiftId, patch);
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commit],
  );

  const cancelSpecial = useCallback(
    (shiftId: string) => {
      let resultError: string | null = null;
      commit((latest) => {
        const result = cancelSpecialShift(latest, shiftId);
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commit],
  );

  const resetWeek = useCallback(() => {
    if (!weekId) return;
    commit((latest) => resetWeekToTemplates(latest, weekId));
  }, [commit, weekId]);

  const submitAvailability = useCallback(
    (workerId: string, available: AvailabilityCellRef[]) => {
      if (!weekId) return "השבוע אינו תקין";
      let resultError: string | null = null;
      commit((latest) => {
        const result = submitWorkerAvailability(latest, {
          workerId,
          weekId,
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
    [commit, weekId],
  );

  const tryRemove = useCallback((assignmentId: string) => {
    const latest = loadRosterState();
    const result = removeAssignment(latest, assignmentId);
    if (!result.ok) return result.error;
    if (!saveRosterState(result.state)) return "השמירה המקומית נכשלה";
    setState(result.state);
    return null;
  }, []);

  const tryRelocate = useCallback(
    (
      assignmentId: string,
      targetInstanceId: string,
      targetAssignmentId: string | null,
    ) => {
      const latest = loadRosterState();
      const result = relocateAssignment(
        latest,
        assignmentId,
        targetInstanceId,
        targetAssignmentId,
      );
      if (!result.ok) return result.error;
      if (!saveRosterState(result.state)) return "השמירה המקומית נכשלה";
      setState(result.state);
      return null;
    },
    [],
  );

  const tryReplace = useCallback((assignmentId: string, workerId: string) => {
    const latest = loadRosterState();
    const result = replaceAssignment(latest, assignmentId, workerId);
    if (!result.ok) return result.error;
    if (!saveRosterState(result.state)) return "השמירה המקומית נכשלה";
    setState(result.state);
    return null;
  }, []);

  const changeHeadcount = useCallback((instanceId: string, requiredHeadcount: number) => {
    let resultError: string | null = null;
    commit((latest) => {
      const result = updateInstanceHeadcount(latest, instanceId, requiredHeadcount);
      if (!result.ok) {
        resultError = result.error;
        return latest;
      }
      return result.state;
    });
    return resultError;
  }, [commit]);

  const saveWorkerProfile = useCallback(
    (workerId: string, patch: { role: string; unit: string }) => {
      let resultError: string | null = null;
      commit((latest) => {
        const result = updateWorkerProfile(latest, workerId, patch);
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commit],
  );

  const publishWeek = useCallback(
    (published: boolean) => {
      if (!weekId) return "השבוע אינו תקין";
      let resultError: string | null = null;
      commit((latest) => {
        const result = setWeekPublished(latest, weekId, published);
        if (!result.ok) {
          resultError = result.error;
          return latest;
        }
        return result.state;
      });
      return resultError;
    },
    [commit, weekId],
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

function weekIdFor(startDate: string, fallback: string | null): string {
  return fallback ?? getWeekId(new Date(`${startDate}T00:00:00`));
}
