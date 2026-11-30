import type { RollEvent } from "pollyroll";
import type { DiceTray, Skin } from "pollyroll/render";

import type { DiceLook } from "./look";
import { TRAY_LABELS, type RollPlan } from "./plan";

/**
 * The one WebGL dice tray of the session (docs/plans/dice.md, "iOS memory"): made on the first
 * roll, shared by every roll after it, never one per dialog. It stops drawing once the dice settle
 * (pollyroll's own frame loop), draws at most 2 device pixels per CSS pixel, and is thrown away when
 * the page has been hidden a while, to be made again on the next roll. A lost WebGL context throws
 * it away for good: the rolls read as numbers from then on, never a broken tray.
 */
export type TrayStatus = "untried" | "ready" | "unsupported" | "lost";

/** How long the page stays hidden before the tray gives its GPU memory back. */
export const HIDDEN_DISPOSE_MS = 30_000;

let tray: DiceTray | null = null;
let status: TrayStatus = "untried";
let hiddenTimer: ReturnType<typeof setTimeout> | undefined;

export const trayStatus = () => status;

/** Whether this browser has WebGL2 at all; asked without making a context, which would cost one. */
export const hasWebGL2 = () => typeof window !== "undefined" && "WebGL2RenderingContext" in window;

function onVisibility() {
  clearTimeout(hiddenTimer);
  if (document.visibilityState === "hidden") {
    hiddenTimer = setTimeout(disposeTray, HIDDEN_DISPOSE_MS);
  }
}

export function disposeTray() {
  clearTimeout(hiddenTimer);
  document.removeEventListener("visibilitychange", onVisibility);
  tray?.dispose();
  tray = null;
  if (status === "ready") status = "untried";
}

function onLost() {
  disposeTray();
  status = "lost";
}

const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");

/** The tray's event for a plan: our values, a fresh throw. */
export function trayEvent(plan: RollPlan): RollEvent {
  return {
    v: 1,
    id: randomHex(16),
    notation: plan.notation,
    dice: plan.bodies.map((body) => ({ ...body, group: 0 })),
    modifier: plan.modifier,
    seed: randomHex(16),
    createdAt: Date.now(),
  };
}

export const traySkin = (look: DiceLook): Skin => ({
  material: "plastic",
  color: [look.body, look.edge],
  labelColor: look.label,
  labelStyle: "engraved",
  pattern: "gradient",
});

async function ensureTray(host: HTMLElement) {
  if (tray) return tray;
  const { createDiceTray } = await import("pollyroll/render");
  if (tray) return tray; // another roll made it while this one waited for the chunk
  const made = createDiceTray(host, {
    maxDpr: 2,
    reducedMotion: "auto", // reduced motion: the dice appear settled, no throw
    labels: TRAY_LABELS,
    labelFont: '"Fraunces Variable", Georgia, serif',
  });
  if (!made.supported) {
    made.dispose();
    status = "unsupported";
    return null;
  }
  host.querySelector("canvas")?.addEventListener("webglcontextlost", onLost);
  document.addEventListener("visibilitychange", onVisibility);
  tray = made;
  status = "ready";
  return made;
}

/** Throws the plan's dice on the tray; resolves once they settle, false when the tray can't draw. */
export async function throwOnTray(host: HTMLElement, plan: RollPlan, look: DiceLook) {
  const ready = await ensureTray(host);
  if (!ready) return false;
  ready.setSkin(traySkin(look));
  await ready.playRoll(trayEvent(plan));
  return status === "ready";
}

/** Takes the dice off the tray (it stops drawing) without giving the tray up. */
export function clearTray() {
  tray?.clear();
}
