import { lazy, Suspense, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import type { Strikes } from "@/features/battles/hooks/useStrikes";
import { whenAnimationEnds } from "@/lib/motion/play-once";

import { ArrowShape, Burst, SlashCut, StrikeFlight } from "./StrikeArt";
import StrikeFall from "./StrikeFall";
import {
  afterClosingSurfaces,
  boxOf,
  crackBoxOf,
  readerBusy,
  scrollToCard,
  strikeCard,
  strikeSideChip,
  viewport,
} from "./strike-dom";
import { centre, flight, scrollFirst, type Box } from "./strike-geometry";
import type { Strike } from "./strike-plan";
import { sceneOf, type Scene } from "./strike-scene";

// the accolades' drawing loads after the screen (its chunk is the medals' own)
const medals = () => import("./StrikeMedals");
const MedalDrop = lazy(() => medals().then((module) => ({ default: module.MedalDrop })));
const WarmMedals = lazy(() => medals().then((module) => ({ default: module.WarmMedals })));

const placed = (box: Box): CSSProperties => ({
  transform: `translate(${box.left}px, ${box.top}px)`,
  width: box.width,
  height: box.height,
});

/** Where the attack lands: a cut across a card, a shot stuck in it, a burst of magic or a blow. */
function StrikeHit({ scene }: { scene: Scene }) {
  const { hit, path, theme } = scene;
  if (!hit || !theme) return null;
  const point = centre(hit);
  const size = scene.onCard ? Math.min(120, Math.max(64, hit.height * 0.7)) : hit.height * 1.4;
  const burst = (
    <div
      className="strike-piece strike-hit"
      style={{ transform: `translate(${point.x - size / 2}px, ${point.y - size / 2}px)` }}
    >
      <Burst theme={theme} size={size} />
    </div>
  );
  if (!scene.onCard) return burst;
  if (theme === "melee") {
    return (
      <div data-strike-hit="melee" className="strike-piece strike-hit" style={placed(hit)}>
        <SlashCut />
      </div>
    );
  }
  const angle = path ? flight(path.from, path.to).angle : 0;
  return (
    <>
      {burst}
      {theme === "shooting" ? (
        // the arrow stays where it struck, its tip in the card
        <div
          className="strike-piece strike-hit"
          style={{ transform: `translate(${point.x}px, ${point.y}px) rotate(${angle}deg)` }}
        >
          <ArrowShape style={{ position: "absolute", left: -60, top: -9 }} />
        </div>
      ) : null}
    </>
  );
}

/** One strike: brings another player's victim into view first, then lays it out and plays it. */
function StrikeRun({ strike, onDone }: { strike: Strike; onDone: (id: number) => void }) {
  const [scene, setScene] = useState<Scene | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    let stop: () => void = () => undefined;
    const measure = () => {
      const victimCard = strikeCard(strike.victim);
      const measured = {
        killerCard: boxOf(strikeCard(strike.killer)),
        killerChip: boxOf(strikeSideChip(strike.killerSide)),
        victimCard: boxOf(victimCard),
        victimChip: boxOf(strikeSideChip(strike.victimSide)),
        crack: crackBoxOf(victimCard),
      };
      const laid = sceneOf(strike, measured, viewport());
      if (laid) setScene(laid);
      else onDone(strike.id);
    };
    const play = () => {
      stop = afterClosingSurfaces(measure);
    };
    const card = strikeCard(strike.victim);
    const busy = readerBusy();
    if (card && scrollFirst({ own: strike.own, victim: boxOf(card), view: viewport(), busy })) {
      const unscroll = scrollToCard(card, play);
      return () => {
        unscroll();
        stop();
      };
    }
    play();
    return () => stop();
    // a strike is laid out once, when it comes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!scene || !root.current) return;
    return whenAnimationEnds(root.current, () => onDone(strike.id));
  }, [onDone, scene, strike.id]);

  if (!scene) return null;
  const { path, theme } = scene;
  const flying = path && theme && theme !== "other" ? { path, theme } : null;
  return (
    <div
      ref={root}
      data-strike={strike.id}
      data-flies={flying ? "" : undefined}
      data-medals={scene.medals.length ? "" : undefined}
      className="strike-run"
    >
      {scene.flash ? (
        <div className="strike-piece strike-flash" style={placed(scene.flash)}>
          <div className="absolute inset-0 border-2 border-ember bg-[var(--ember-tint)]" />
        </div>
      ) : null}
      {flying ? (
        <StrikeFlight
          theme={flying.theme}
          path={{ ...flying.path, angle: flight(flying.path.from, flying.path.to).angle }}
        />
      ) : null}
      <StrikeHit scene={scene} />
      {scene.fall ? (
        <StrikeFall seed={strike.id} card={scene.fall.card} crack={scene.fall.crack} />
      ) : null}
      {scene.flash && scene.medals.length ? (
        <Suspense fallback={null}>
          <MedalDrop killer={strike.killer ?? ""} box={scene.flash} codes={scene.medals} />
        </Suspense>
      ) : null}
    </div>
  );
}

/**
 * The battle's kills and outs of action played on a layer of their own over the screen (William,
 * 10 Dec 2026), which takes no pointer and never stands in a tap's way, as the dice tray doesn't.
 */
export default function StrikeLayer({ strikes }: { strikes: Strikes }) {
  return (
    <>
      <Suspense fallback={null}>
        <WarmMedals />
      </Suspense>
      {strikes.runs.length
        ? createPortal(
            <div className="strike-layer" aria-hidden="true">
              {strikes.runs.map((strike) => (
                <StrikeRun key={strike.id} strike={strike} onDone={strikes.done} />
              ))}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
