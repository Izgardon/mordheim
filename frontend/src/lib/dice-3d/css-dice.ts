import type { DiceLook } from "./look";
import type { RollPlan } from "./plan";

/**
 * The dice without WebGL2 (docs/plans/dice.md): our own CSS cubes for D6, 2D6, 3D6, a D66 (the
 * tens cube first) and a D3 (a cube marked 1, 1, 2, 2, 3, 3), tumbling to the face we give them,
 * and a flipping token for the D8 to D100. Reduced motion shows them landed.
 */
export const CSS_THROW_MS = 1100;

/** Each face's number and the turn (X, Y degrees) that brings it to the front. */
const FACES: Record<number, [number, number]> = {
  1: [0, 0],
  2: [-90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [90, 0],
  6: [0, 180],
};
/** Where each face sits on the cube. */
const FACE_PLACES: Record<number, string> = {
  1: "rotateY(0deg)",
  2: "rotateX(90deg)",
  3: "rotateY(90deg)",
  4: "rotateY(-90deg)",
  5: "rotateX(-90deg)",
  6: "rotateY(180deg)",
};
const D3_MARKS = ["1", "1", "2", "2", "3", "3"];

const reducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The cubes' faces up, in throw order: a D66's tens then units, a D3's marked face. */
export function cubeFaces(plan: RollPlan, pick: () => number = Math.random): number[] | null {
  if (plan.die === "D66")
    return plan.values.flatMap((value) => [Math.floor(value / 10), value % 10]);
  if (plan.die === "D6") return plan.values;
  // a D3 lands on one of the two faces marked with its value
  if (plan.die === "D3") return plan.values.map((value) => value * 2 - (pick() < 0.5 ? 1 : 0));
  return null;
}

function cube(face: number, marks: string[] | null, spin: number) {
  const die = document.createElement("div");
  die.className = "d3d-cube";
  for (let n = 1; n <= 6; n++) {
    const side = document.createElement("span");
    side.className = "d3d-face";
    side.style.transform = `${FACE_PLACES[n]} translateZ(var(--d3d-half))`;
    side.textContent = marks ? marks[n - 1] : String(n);
    die.appendChild(side);
  }
  const [x, y] = FACES[face];
  die.dataset.face = String(face);
  die.style.setProperty("--d3d-to", `rotateX(${x + 720 * spin}deg) rotateY(${y + 1080 * spin}deg)`);
  return die;
}

function token(value: number, spin: number) {
  const coin = document.createElement("div");
  coin.className = "d3d-token";
  coin.textContent = String(value);
  coin.style.setProperty("--d3d-to", `rotateY(${1440 * spin}deg)`);
  return coin;
}

/** Throws the plan's dice into `host` as CSS; resolves once they land. */
export function throwCss(host: HTMLElement, plan: RollPlan, look: DiceLook): Promise<void> {
  host.replaceChildren();
  host.style.setProperty("--d3d-body", look.body);
  host.style.setProperty("--d3d-edge", look.edge);
  host.style.setProperty("--d3d-label", look.label);
  const still = reducedMotion();
  const spin = still ? 0 : 1;
  const faces = cubeFaces(plan);
  const marks = plan.die === "D3" ? D3_MARKS : null;
  const dice = faces
    ? faces.map((face) => cube(face, marks, spin))
    : plan.values.map((value) => token(value, spin));
  dice.forEach((die, index) => {
    die.style.setProperty("--d3d-delay", `${still ? 0 : index * 60}ms`);
    host.appendChild(die);
  });
  if (still) {
    host.dataset.landed = "";
    return Promise.resolve();
  }
  delete host.dataset.landed;
  // one frame at the start pose, then the turn to the landed face
  void host.offsetWidth;
  host.dataset.landed = "";
  return new Promise((resolve) => setTimeout(resolve, CSS_THROW_MS + dice.length * 60));
}

export function clearCss(host: HTMLElement) {
  host.replaceChildren();
  delete host.dataset.landed;
}
