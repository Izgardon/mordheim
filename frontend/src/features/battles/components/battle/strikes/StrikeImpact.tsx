import { ArrowShape } from "./StrikeFlightArt";
import { impactArt, SlashCut } from "./StrikeImpactArt";
import { centre, type Box } from "./strike-geometry";
import type { HitOn } from "./strike-scene";
import type { StrikeTheme } from "./strike-plan";

/** How big a hit lands: a heavy blow bigger than the rest. */
const sizeOf = (hit: Box, on: HitOn, theme: StrikeTheme) =>
  (on === "card" ? Math.min(170, Math.max(100, Math.min(hit.width, hit.height))) : 120) *
  (theme === "other" ? 1.35 : 1);

/**
 * The hit as it lands on the victim's card, his side's chip, or the screen's edge (the drawings
 * are `StrikeImpactArt`): a blade's cut across it, the hit's own drawing about its middle, and a
 * shot's arrow left stuck in it.
 */
export default function StrikeImpact({
  seed,
  theme,
  hit,
  on,
  angle,
}: {
  seed: number;
  theme: StrikeTheme;
  hit: Box;
  on: HitOn;
  angle: number;
}) {
  const point = centre(hit);
  const size = sizeOf(hit, on, theme);
  const backhand = Math.cos((angle * Math.PI) / 180) < -0.2;
  return (
    <>
      {theme === "melee" ? (
        <div
          data-strike-hit="melee"
          className="strike-piece strike-hit"
          style={{
            transform: `translate(${on === "edge" ? point.x - size / 2 : hit.left}px, ${on === "edge" ? point.y - size / 2 : hit.top}px)`,
            width: on === "edge" ? size : hit.width,
            height: on === "edge" ? size : hit.height,
          }}
        >
          <SlashCut backhand={backhand} />
        </div>
      ) : null}
      <div
        data-strike-hit={theme === "melee" ? undefined : theme}
        className="strike-piece strike-hit"
        style={{ transform: `translate(${point.x - size / 2}px, ${point.y - size / 2}px)` }}
      >
        <svg width={size} height={size} viewBox="-50 -50 100 100" className="overflow-visible">
          {impactArt(theme, seed, angle)}
        </svg>
      </div>
      {theme === "shooting" ? (
        // the arrow stays where it struck, its tip in the card
        <div
          className="strike-piece strike-hit"
          style={{ transform: `translate(${point.x}px, ${point.y}px) rotate(${angle}deg)` }}
        >
          <div className="strike-thunk">
            <ArrowShape />
          </div>
        </div>
      ) : null}
    </>
  );
}
