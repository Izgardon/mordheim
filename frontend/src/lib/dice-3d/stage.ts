import "./dice-3d.css";

import { clearCss, throwCss } from "./css-dice";
import { diceLook } from "./look";
import { freeInsets, openPanel } from "./placement";
import { chooseRenderer, planRoll, readoutLines, type RollPlan, type ShownRoll } from "./plan";
import { clearTray, hasWebGL2, throwOnTray, trayStatus } from "./tray";

/**
 * The overlay the dice are thrown on: one for the session, fixed above every dialog and sheet, and
 * never in the way (it takes no pointer, so the page under it stays usable throughout). A roll
 * throws its dice, reads the result out large once they land, holds it a moment, then fades.
 */
export const HOLD_MS = 1400;
export const FADE_MS = 300;
/** The longest a throw may take before the result reads out anyway. */
export const THROW_LIMIT_MS = 4000;

type Overlay = {
  root: HTMLElement;
  tray: HTMLElement;
  css: HTMLElement;
  total: HTMLElement;
  detail: HTMLElement;
  who: HTMLElement;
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
  part("div", "d3d-scrim", root).setAttribute("aria-hidden", "true");
  const table = part("div", "d3d-table", root);
  table.setAttribute("aria-hidden", "true");
  const tray = part("div", "d3d-tray", table);
  const css = part("div", "d3d-css", table);
  const readout = part("div", "d3d-readout", root);
  const total = part("div", "d3d-total", readout);
  const detail = part("div", "d3d-detail", readout);
  const who = part("div", "d3d-who", readout);
  document.body.appendChild(root);
  return { root, tray, css, total, detail, who };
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

function readOut(o: Overlay, plan: RollPlan, roll: ShownRoll) {
  const [total, detail, who] = readoutLines(plan, roll);
  o.total.textContent = total;
  o.detail.textContent = detail;
  o.who.textContent = who;
  // another player's roll is news to a screen reader; your own is on the page already
  if (roll.who) o.root.setAttribute("role", "status");
  else o.root.removeAttribute("role");
  o.root.dataset.state = "read";
}

/** Shows one roll; a newer roll takes the overlay over from it. */
export async function show(roll: ShownRoll) {
  const plan = planRoll(roll);
  if (!plan) return;
  const mine = ++current;
  overlay ??= makeOverlay();
  const o = overlay;
  o.total.textContent = "";
  o.detail.textContent = "";
  o.who.textContent = "";
  clearCss(o.css);
  const free = freeInsets({ width: window.innerWidth, height: window.innerHeight }, openPanel());
  o.root.style.right = `${free.right}px`;
  o.root.style.bottom = `${free.bottom}px`;
  o.root.dataset.state = "throw";
  try {
    await Promise.race([throwDice(o, plan, roll), wait(THROW_LIMIT_MS)]);
  } catch {
    // the dice are decoration: a failed throw still reads the result out
  }
  if (mine !== current) return;
  readOut(o, plan, roll);
  await wait(HOLD_MS);
  if (mine !== current) return;
  o.root.dataset.state = "fade";
  await wait(FADE_MS);
  if (mine !== current) return;
  o.root.dataset.state = "off";
  clearTray();
  clearCss(o.css);
}
