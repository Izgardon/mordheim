import { useState } from "react";

import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/get-error-message";

import { useDistrictHolding } from "../api/map-queries";
import type { MapDistrict, MapTaker, MapWarning } from "../types";

const SELECT = "min-h-10 border border-strong bg-page px-2 text-sm text-ink";

/**
 * An open district's Take it (for one of your warbands, picked when you have several) and Give it
 * up, as its `capabilities` allow; the server's warnings show under them after.
 */
export default function DistrictHolding({
  campaignId,
  district,
  takers,
}: {
  campaignId: number;
  district: MapDistrict;
  takers: MapTaker[];
}) {
  const holding = useDistrictHolding(campaignId);
  const others = takers.filter((taker) => taker.id !== district.holder?.id);
  const [picked, setPicked] = useState<number | null>(null);
  const [warnings, setWarnings] = useState<MapWarning[]>([]);
  const [error, setError] = useState("");
  const forId = others.some((taker) => taker.id === picked) ? picked : (others[0]?.id ?? null);
  const act = (action: "take" | "give-up", warbandId?: number) => {
    setError("");
    setWarnings([]);
    holding.mutate(
      { district, action, warbandId },
      {
        onSuccess: (answer) => setWarnings(answer.warnings),
        onError: (failure) => setError(getErrorMessage(failure, "Couldn't change who holds it.")),
      }
    );
  };
  const canTake = district.capabilities.take && others.length > 0;
  const canGiveUp = district.capabilities.give_up;
  if (!canTake && !canGiveUp && !warnings.length && !error) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {canTake && others.length > 1 ? (
          <select
            aria-label="Take it for"
            className={SELECT}
            value={forId ?? ""}
            onChange={(event) => setPicked(Number(event.target.value))}
          >
            {others.map((taker) => (
              <option key={taker.id} value={taker.id}>
                {taker.name}
              </option>
            ))}
          </select>
        ) : null}
        {canTake ? (
          <Button
            size="sm"
            disabled={holding.isPending || !forId}
            onClick={() => forId && act("take", forId)}
          >
            {others.length === 1 && !others[0].mine ? `Take it for ${others[0].name}` : "Take it"}
          </Button>
        ) : null}
        {canGiveUp ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={holding.isPending}
            onClick={() => act("give-up")}
          >
            Give it up
          </Button>
        ) : null}
      </div>
      {warnings.map((warning) => (
        <p key={warning.code} role="status" className="m-0 text-sm font-semibold text-danger">
          {warning.message}
        </p>
      ))}
      {error ? (
        <p role="alert" className="m-0 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
