import { lazy, Suspense, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import type { Strikes } from "@/features/battles/hooks/useStrikes";
import { whenAnimationEnds } from "@/lib/motion/play-once";

import StrikeFall from "./StrikeFall";
import { StrikeFlight, StrikeMotes } from "./StrikeFlightArt";
import StrikeImpact from "./StrikeImpact";
import StrikeWindup from "./StrikeWindup";
import {
  afterBeat,
  afterOwnSheet,
  boxOf,
  crackBoxOf,
  fadeAtEnd,
  readerBusy,
  scrollToCard,
  seenBoxOf,
  shake,
  shownBoxOf,
  strikeCard,
  strikeSideChip,
  viewport,
} from "./strike-dom";
import { scrollFirst, type Box } from "./strike-geometry";
import type { Strike } from "./strike-plan";
import { sceneOf, type Scene } from "./strike-scene";
import { holdStrip } from "./strip-peek";

// the accolades' drawing loads after the screen (its chunk is the medals' own)
const medals = () => import("./StrikeMedals");
const MedalDrop = lazy(() => medals().then((module) => ({ default: module.MedalDrop })));
const WarmMedals = lazy(() => medals().then((module) => ({ default: module.WarmMedals })));

const placed = (box: Box): CSSProperties => ({
  transform: `translate(${box.left}px, ${box.top}px)`,
  width: box.width,
  height: box.height,
});

const none = () => undefined;

/** Lays the strike out from the screen as it is now: what it lands on, and the line it cracks. */
function layOut(strike: Strike): {
  scene: Scene | null;
  struck: HTMLElement | null;
  stats: Element | null;
} {
  const victimCard = strikeCard(strike.victim);
  const victimChip = strikeSideChip(strike.victimSide);
  const scene = sceneOf(
    strike,
    {
      killerCard: seenBoxOf(strikeCard(strike.killer)),
      killerChip: seenBoxOf(strikeSideChip(strike.killerSide)),
      victimCard: seenBoxOf(victimCard),
      victimChip: seenBoxOf(victimChip),
      crack: crackBoxOf(victimCard),
    },
    viewport()
  );
  const struck = scene?.on === "card" ? victimCard : scene?.on === "chip" ? victimChip : null;
  const stats = scene?.fall
    ? (victimCard?.querySelector("[data-strike-part='stats']") ?? null)
    : null;
  return { scene, struck, stats };
}

/**
 * One strike: waits for the reader's own kill sheet to go, or brings another player's victim into
 * view, then lays it out and plays it.
 */
function StrikeRun({ strike, onDone }: { strike: Strike; onDone: (id: number) => void }) {
  const [scene, setScene] = useState<Scene | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    let stop: () => void = none;
    let unshake: () => void = none;
    let unfade: () => void = none;
    let unpeek: () => void = none;
    // a phone's strip scrolled away comes back first, so the strike can land on its chips
    const play = () => {
      unpeek = holdStrip(lay);
    };
    const lay = () => {
      const laid = layOut(strike);
      if (!laid.scene) {
        onDone(strike.id);
        return;
      }
      setScene(laid.scene);
      const lands = laid.scene.flight ? "flies" : "at-once";
      unshake = shake(laid.struck, lands);
      unfade = fadeAtEnd(laid.stats, lands);
    };
    const end = () => {
      stop();
      unshake();
      unfade();
      unpeek();
    };
    if (strike.own) {
      stop = afterOwnSheet(play);
      return end;
    }
    const card = strikeCard(strike.victim);
    const seen = { victim: boxOf(card), seen: shownBoxOf(card) };
    if (card && scrollFirst({ own: false, ...seen, busy: readerBusy() })) {
      stop = scrollToCard(card, () => {
        stop = afterBeat(play);
      });
      return end;
    }
    play();
    return end;
    // a strike is laid out once, when it comes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!scene || !root.current) return;
    return whenAnimationEnds(root.current, () => onDone(strike.id));
  }, [onDone, scene, strike.id]);

  if (!scene) return null;
  const { flight, hit, on, theme } = scene;
  const flies = flight && theme && theme !== "other" ? theme : null;
  return (
    <div
      ref={root}
      data-strike={strike.id}
      data-flies={flies ? "" : undefined}
      data-medals={scene.medals.length ? "" : undefined}
      className="strike-run"
    >
      {scene.flash ? (
        <div className="strike-piece strike-flash" style={placed(scene.flash)}>
          <div className="absolute inset-0 border-[3px] border-ember-hi bg-[var(--ember-tint)] shadow-[inset_0_0_26px_var(--ember)]" />
        </div>
      ) : null}
      {flies && flight && scene.windup ? (
        <StrikeWindup theme={flies} at={scene.windup} angle={flight.angle} />
      ) : null}
      {flies && flight ? <StrikeFlight theme={flies} flight={flight} /> : null}
      {flies === "magic" && flight ? <StrikeMotes flight={flight} /> : null}
      {theme && hit && on ? (
        <StrikeImpact
          seed={strike.id}
          theme={theme}
          hit={hit}
          on={on}
          angle={flight ? flight.angle - flight.arc.tilt : 0}
        />
      ) : null}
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
