import type { ReactNode } from "react";

import type { MapDistrict, MapTaker } from "../types";
import DistrictHolding from "./DistrictHolding";
import { markerColour } from "./DistrictNode";

const LABEL = "text-[11px] font-bold uppercase tracking-[0.12em] text-faint";

/**
 * An open district: who holds it (with Take it and Give it up), its rules line by line, and the
 * districts its roads lead to, each opening that one.
 */
export default function DistrictDetail({
  campaignId,
  district,
  neighbours,
  takers,
  onOpen,
  actions,
}: {
  campaignId: number;
  district: MapDistrict;
  neighbours: MapDistrict[];
  takers: MapTaker[];
  onOpen: (district: MapDistrict) => void;
  /** The editor's Edit, for those who manage the map. */
  actions?: ReactNode;
}) {
  const holder = district.holder;
  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Held by" className="flex flex-col gap-2">
        <span className={LABEL}>Held by</span>
        <p className="m-0 flex items-center gap-2 text-sm text-ink">
          {holder ? (
            <>
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 border border-strong"
                style={{
                  backgroundColor: markerColour(district) ?? undefined,
                  borderRadius: "50%",
                }}
              />
              <span>
                <strong className="text-head">{holder.name}</strong>
                <span className="text-muted-foreground"> · {holder.player}</span>
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Nobody</span>
          )}
        </p>
        <DistrictHolding campaignId={campaignId} district={district} takers={takers} />
      </section>
      {district.rules.length ? (
        <section aria-label="Rules" className="flex flex-col gap-3">
          {district.rules.map((rule, index) => (
            <p key={index} className="m-0 whitespace-pre-line text-sm leading-relaxed text-text2">
              {rule.title ? <strong className="text-head">{rule.title}: </strong> : null}
              {rule.text}
            </p>
          ))}
        </section>
      ) : null}
      {neighbours.length ? (
        <section aria-label="Connected districts" className="flex flex-col gap-2">
          <span className={LABEL}>Connected districts</span>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {neighbours.map((next) => (
              <li key={next.id}>
                <button
                  type="button"
                  onClick={() => onOpen(next)}
                  className="min-h-9 text-left text-sm font-semibold text-accent-text underline-offset-2 hover:underline"
                >
                  {next.name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
