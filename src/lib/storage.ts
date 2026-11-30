import type { PersistedState } from "./types";
import { STORAGE_KEY, STORAGE_VERSION } from "./constants";
import { createInitialState } from "./demo-data";
import { ensureScheduling } from "./scheduling/demo-data";

/** Last version that had no `scheduling` slice — migrated in place. */
const LEGACY_VERSION_WITHOUT_SCHEDULING = 6;

export function loadState(): PersistedState {
  if (typeof window === "undefined") {
    return createInitialState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();

    const parsed = JSON.parse(raw) as PersistedState;
    if (!parsed) return createInitialState();

    if (
      parsed.version === STORAGE_VERSION ||
      parsed.version === LEGACY_VERSION_WITHOUT_SCHEDULING
    ) {
      // Keeps existing availability-form data; adds / rolls the schedule.
      return ensureScheduling({ ...parsed, version: STORAGE_VERSION });
    }

    return createInitialState();
  } catch {
    return createInitialState();
  }
}

export function saveState(state: PersistedState): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota or private mode — fail silently for prototype
  }
}

export function clearState(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}
