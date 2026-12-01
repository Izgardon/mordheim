import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { WarbandHero } from "@/features/warbands/types/warband-types";
import { getErrorMessage } from "@/lib/get-error-message";
import { cn } from "@/lib/utils";

import { useLocationVisit } from "../api/location-queries";
import { outsideRange } from "../hero-picks";
import type { CampaignLocation } from "../types";

/**
 * Visit: pick the heroes who go, nobody at first and Visit greyed until one is, then confirm
 * before they are sent (William, 1 Dec 2026: "make it default to nobody picked and button
 * greyed"), since a visit may spend their trading action. A pick outside the location's range
 * warns and still goes; so does a hero whose trading action is spent where the location takes it.
 */
export default function LocationVisit({
  location,
  warbandId,
  heroes,
}: {
  location: CampaignLocation;
  warbandId: number;
  heroes: WarbandHero[];
}) {
  const visit = useLocationVisit(warbandId);
  const [picked, setPicked] = useState<number[]>([]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const toggle = (id: number) =>
    setPicked((now) => (now.includes(id) ? now.filter((entry) => entry !== id) : [...now, id]));
  const outside = picked.length > 0 && outsideRange(location, picked.length, heroes.length);
  const going = heroes.filter((hero) => picked.includes(hero.id));
  const names = going.map((hero) => hero.name);
  const who =
    names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  const send = () => {
    setError("");
    setAsking(false);
    visit.mutate(
      { locationId: location.id, heroIds: going.map((hero) => hero.id) },
      {
        onSuccess: () => setPicked([]),
        onError: (failure) => setError(getErrorMessage(failure, "Couldn't send the heroes.")),
      }
    );
  };

  if (!heroes.length) return null;
  return (
    <section
      aria-label={`Visit ${location.name}`}
      className="flex flex-col gap-2 border-t border-line pt-3"
    >
      <div role="group" aria-label="Heroes who go" className="flex flex-wrap gap-1.5">
        {heroes.map((hero) => {
          const spent = location.takes_trading_action && hero.trading_action === false;
          return (
            // a spent trading action reads at a glance, struck through and faded, not as a word
            // (William, 23 Nov 2026); it can still go, and the server warns
            <Chip
              key={hero.id}
              pressed={picked.includes(hero.id)}
              onClick={() => toggle(hero.id)}
              title={spent ? "Trading action spent" : undefined}
              aria-description={spent ? "Trading action spent" : undefined}
              className={cn(spent && "border-dashed opacity-55 line-through")}
            >
              {hero.name}
            </Chip>
          );
        })}
      </div>
      {outside ? (
        <p className="m-0 text-xs font-semibold text-danger">{`${location.name} is for ${location.heroes_text.toLowerCase()}.`}</p>
      ) : null}
      {error ? (
        <p role="alert" className="m-0 text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Button
        size="sm"
        className="self-start"
        disabled={!picked.length || visit.isPending}
        onClick={() => setAsking(true)}
      >
        {visit.isPending ? "Sending…" : "Visit"}
      </Button>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Visit ${location.name}?`}
        description={
          location.takes_trading_action
            ? `${who} ${going.length === 1 ? "spends his" : "spend their"} trading action.`
            : `${who} ${going.length === 1 ? "goes" : "go"} to ${location.name}.`
        }
        confirmText="Visit"
        cancelText="Not yet"
        confirmVariant="primary"
        onConfirm={send}
      />
    </section>
  );
}
