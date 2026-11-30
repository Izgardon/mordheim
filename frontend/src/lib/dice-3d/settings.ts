import { useSyncExternalStore } from "react";

/**
 * Dice on the screen, on or off, per device (Account → Appearance). A per-viewer convenience kept
 * in localStorage: storage failing (private mode, blocked site data) reads as the default, On, and
 * a change holds until the page reloads.
 */
export const DICE_3D_STORAGE_KEY = "mordheim_dice_3d";

const listeners = new Set<() => void>();
let unsaved: boolean | null = null;

/** Whether this device shows dice on the screen: On unless turned off here. */
export function dice3dEnabled(): boolean {
  if (unsaved !== null) return unsaved;
  try {
    return window.localStorage.getItem(DICE_3D_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setDice3dEnabled(enabled: boolean) {
  unsaved = null;
  try {
    window.localStorage.setItem(DICE_3D_STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    unsaved = enabled; // private mode or full storage: kept for this page only
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The switch's state, re-rendering when it changes. */
export function useDice3dEnabled() {
  return useSyncExternalStore(subscribe, dice3dEnabled, () => true);
}
