import "./dice-3d.css";

import { clearCss, throwCss } from "./css-dice";
import { diceLook } from "./look";
import { freeInsets, openPanel } from "./placement";
import { chooseRenderer, planRoll, type RollPlan, type ShownRoll } from "./plan";
import { clearTray, hasWebGL2, throwOnTray, trayStatus } from "./tray";

/**
 * The overlay the dice are thrown on: one for the session, fixed above every dialog and sheet, and
 * never in the way. It dims nothing and takes no pointer, so the page under it stays usable
 * throughout (William, 2 Dec 2026: "a user should be able to interact with the screen
 * immediately"). The result is never read out here: it is on the page already, where it was rolled.
 * A roll throws its dice, lets them lie a moment once they land, then fades.
 */
export const SETTLE_MS = 500;
export const FADE_MS = 300;
/** The longest a throw may take before the dice fade anyway. */
export const THROW_LIMIT_MS = 4000;

type Overlay = {
  root: HTMLElement;
  tray: HTMLElement;
  css: HTMLElement;
};

let overlay: Overlay | null = null;
let current = 0;

function part(tag: string, className: string, parent: HTMLElement) {
  const element = document.createElement(tag);
  element.className = className;
  parent.appendChild(element);
  return element;
}

function makeOverlay(): Overlay {
  const root = document.createElement("div");
  root.className = "d3d-overlay";
  root.dataset.state = "off";
  root.setAttribute("aria-hidden", "true");
  const table = part("div", "d3d-table", root);
  const tray = part("div", "d3d-tray", table);
  const css = part("div", "d3d-css", table);
  document.body.appendChild(root);
  return { root, tray, css };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The throw, on the tray, the CSS dice or none (numbers alone). */
async function throwDice(o: Overlay, plan: RollPlan, roll: ShownRoll) {
  const look = diceLook(roll.colour);
  const renderer = chooseRenderer({ webgl2: hasWebGL2(), tray: trayStatus() });
  o.root.dataset.renderer = renderer;
  if (renderer === "webgl" && (await throwOnTray(o.tray, plan, look))) return;
  if (renderer === "numbers" || trayStatus() === "lost") return;
  o.root.dataset.renderer = "css";
  await throwCss(o.css, plan, look);
}

/** Shows one roll; a newer roll takes the overlay over from it. */
export async function show(roll: ShownRoll) {
  const plan = planRoll(roll);
  if (!plan) return;
  const mine = ++current;
  overlay ??= makeOverlay();
  const o = overlay;
  clearCss(o.css);
  const free = freeInsets({ width: window.innerWidth, height: window.innerHeight }, openPanel());
  o.root.style.right = `${free.right}px`;
  o.root.style.bottom = `${free.bottom}px`;
  o.root.dataset.state = "throw";
  try {
    await Promise.race([throwDice(o, plan, roll), wait(THROW_LIMIT_MS)]);
  } catch {
    // the dice are decoration: a failed throw just fades
  }
  if (mine !== current) return;
  o.root.dataset.state = "landed";
  await wait(SETTLE_MS);
  if (mine !== current) return;
  o.root.dataset.state = "fade";
  await wait(FADE_MS);
  if (mine !== current) return;
  o.root.dataset.state = "off";
  clearTray();
  clearCss(o.css);
}
