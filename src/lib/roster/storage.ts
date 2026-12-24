import { STORAGE_KEY } from "../constants";
import { createInitialRosterState } from "./catalog";
import { ROSTER_STORAGE_KEY, ROSTER_STORAGE_VERSION } from "./constants";
import type { RosterState, SpecialShift } from "./types";

function isRosterState(value: unknown): value is RosterState {
  if (!value || typeof value !== "object") return false;
  const state = value as RosterState;
  return (
    state.version === ROSTER_STORAGE_VERSION &&
    Array.isArray(state.units) &&
    Array.isArray(state.templates) &&
    Array.isArray(state.instances) &&
    Array.isArray(state.assignments) &&
    Array.isArray(state.workers) &&
    Array.isArray(state.generatedWeekIds)
  );
}

/** Older saves from this key have no special-area shifts. Missing means empty. */
export function normalizeRosterState(state: RosterState): RosterState {
  const specialShifts = Array.isArray(state.specialShifts)
    ? state.specialShifts
    : [];
  return {
    ...state,
    workers: state.workers,
    assignments: state.assignments,
    specialShifts: specialShifts as SpecialShift[],
  };
}

/** Reads only g1-roster-v1. Never touches the availability store. */
export function loadRosterState(): RosterState {
  if (typeof window === "undefined") {
    return createInitialRosterState();
  }

  try {
    const raw = window.localStorage.getItem(ROSTER_STORAGE_KEY);
    if (!raw) return createInitialRosterState();
    const parsed: unknown = JSON.parse(raw);
    if (!isRosterState(parsed)) return createInitialRosterState();
    return normalizeRosterState(parsed);
  } catch {
    return createInitialRosterState();
  }
}

export function saveRosterState(state: RosterState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota or private mode — keep the in-memory board usable.
  }
}

/** Guard used by tests and diagnostics: availability key is a different store. */
export function availabilityStorageKey(): string {
  return STORAGE_KEY;
}
