/**
 * What a banner hangs from (heraldry): its `bar` and the `top` set on it, and what is `hung` from the
 * bar or stuck in the cloth (chains, trophies, arrows), each a list of our own paths in one metal. The
 * classic shapes share the gilt rod and its finials; the evil ones carry their own (William, 11 Dec
 * 2026: "can edit their bar and top part as well, maybe a few chaos symbols around those parts").
 */
export type Metal = "gilt" | "finial" | "iron" | "bone";

export type Fitting = {
  d: string;
  metal: Metal;
  /** Holes cut by its inner rings (a skull's eyes). */
  evenodd?: boolean;
  /** Drawn as a line this wide rather than filled (a chain's links). */
  line?: number;
};

export type Fittings = { bar: Fitting[]; top: Fitting[]; hung?: Fitting[] };

/** Each metal's light, middle and shadow, from the Forge palette: brass, iron and bone. */
export const METALS: Record<Metal, readonly [string, string, string]> = {
  gilt: ["#f0d48d", "#9a7631", "#5c4519"],
  finial: ["#f6dc95", "#c49a4a", "#7a5a20"],
  iron: ["#a59a8b", "#4a4137", "#1a1613"],
  bone: ["#f2e7d2", "#c9b48a", "#6e5c3e"],
};

const n = (value: number) => Math.round(value * 10) / 10;
const at = (x: number, y: number) => `${n(x)} ${n(y)}`;
/** A circle as a path, drawn clockwise so it joins the rest of its path. */
const ring = (cx: number, cy: number, radius: number) =>
  `M${at(cx - radius, cy)}a${n(radius)} ${n(radius)} 0 1 1 ${n(radius * 2)} 0a${n(radius)} ${n(radius)} 0 1 1 ${n(-radius * 2)} 0Z`;

/**
 * The Chaos star: eight arrows from one heart. Large enough, each arm has its arrowhead; small, it
 * reads as an eight-pointed star.
 */
export function chaosStar(cx: number, cy: number, radius: number) {
  const shaft = radius * 0.11;
  const head = radius * 0.62;
  const wing = radius * 0.24;
  const point = (angle: number, out: number, side: number) =>
    at(
      cx + out * Math.cos(angle) - side * Math.sin(angle),
      cy + out * Math.sin(angle) + side * Math.cos(angle)
    );
  const corner = shaft / Math.sin(Math.PI / 8);
  const parts: string[] = [];
  for (let arm = 0; arm < 8; arm++) {
    const angle = (arm * Math.PI) / 4 - Math.PI / 2;
    parts.push(
      point(angle - Math.PI / 8, corner, 0),
      point(angle, head, -shaft),
      point(angle, head, -wing),
      point(angle, radius, 0),
      point(angle, head, wing),
      point(angle, head, shaft)
    );
  }
  return `M${parts.join("L")}Z`;
}

/** A skull `width` wide, its crown's centre at (cx, cy): to be filled even-odd for its eyes. */
export function skull(cx: number, cy: number, width: number) {
  const s = width;
  const crown = `M${at(cx - 0.32 * s, cy + 0.38 * s)}A${n(0.5 * s)} ${n(0.5 * s)} 0 1 1 ${at(cx + 0.32 * s, cy + 0.38 * s)}V${n(cy + 0.66 * s)}H${n(cx - 0.32 * s)}Z`;
  const eyes =
    ring(cx - 0.2 * s, cy + 0.06 * s, 0.15 * s) + ring(cx + 0.2 * s, cy + 0.06 * s, 0.15 * s);
  const nose = `M${at(cx, cy + 0.22 * s)}L${at(cx + 0.07 * s, cy + 0.36 * s)}H${n(cx - 0.07 * s)}Z`;
  return crown + eyes + nose;
}

/** A hanging chain from (x, top) to (x, bottom): its links face on and edge on in turn. */
export function chain(x: number, top: number, bottom: number) {
  const parts: string[] = [];
  for (let y = top, face = true; y + 5 <= bottom; y += 4, face = !face) {
    parts.push(face ? `M${at(x, y)}a1.7 2.5 0 1 1 0 5a1.7 2.5 0 1 1 0-5Z` : `M${at(x, y)}v5`);
  }
  return parts.join("");
}

/** The classic shapes' gilt rod and its two round finials. */
export const GILT_FITTINGS: Fittings = {
  bar: [
    {
      d: "M1 -8H119A2 2 0 0 1 121 -6V-3A2 2 0 0 1 119 -1H1A2 2 0 0 1 -1 -3V-6A2 2 0 0 1 1 -8Z",
      metal: "gilt",
    },
  ],
  top: [{ d: ring(-3, -4.5, 4.5) + ring(123, -4.5, 4.5), metal: "finial" }],
};
