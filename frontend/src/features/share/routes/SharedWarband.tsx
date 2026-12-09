import { useParams } from "react-router-dom";

import { TitleRule } from "@/components/ui/section-title";
import { Banner } from "@/features/warbands/heraldry/Banner";
import { bannerColour } from "@/features/warbands/heraldry/colours";
import { heraldryOf } from "@/features/warbands/heraldry/heraldry";
import FactsBand from "@/features/warbands/components/page/FactsBand";
import { SECTION_TITLE } from "@/features/warbands/components/page/warband-layout";
import WarbandRules from "@/features/warbands/components/rules/WarbandRules";

import { notShared, usePublicWarband } from "../api/share-queries";
import CopyToWorkshop from "../components/CopyToWorkshop";
import PublicUnitCard from "../components/PublicUnitCard";
import ShareFrame, { NotShared } from "../components/ShareFrame";
import { publicSections } from "../public-unit";
import type { PublicWarband } from "../types";

function Header({ warband }: { warband: PublicWarband }) {
  const raised = heraldryOf(warband);
  return (
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div className="flex min-w-0 items-end gap-5 max-[960px]:w-full max-[960px]:items-start max-[960px]:gap-3">
        {raised ? (
          <Banner
            shape={raised.shape}
            sigil={raised.sigil}
            colour={bannerColour(warband.dice_color)}
            sigilColour={raised.sigilColour}
            label={`${warband.name}'s banner`}
            className="h-[150px] w-auto shrink-0 drop-shadow-[0_6px_8px_rgba(0,0,0,0.55)] max-[960px]:h-[76px]"
          />
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-brass max-[960px]:text-[10px] max-[960px]:tracking-[0.16em]">
            {warband.warband_type ?? "Warband"}
          </span>
          <h1 className="m-0 break-words font-display text-[26px] font-bold leading-tight text-head min-[960px]:text-[40px]">
            {warband.name}
          </h1>
          <TitleRule />
        </div>
      </div>
      <CopyToWorkshop code={warband.share_code} />
    </header>
  );
}

/**
 * A shared warband's public page (`/w/<code>`), read by anyone with the link, signed in or not:
 * its banner, name and type, Copy to my workshop, its cost, rating and units, its rules, then each
 * unit read only.
 */
export default function SharedWarband() {
  const code = useParams().code ?? "";
  const query = usePublicWarband(code);
  const warband = query.data;
  return (
    <ShareFrame>
      {warband ? (
        <>
          <Header warband={warband} />
          <FactsBand
            totals={[
              { label: "Cost", icon: "gold", value: warband.cost, unit: "gc", hint: "" },
              { label: "Rating", icon: "rating", value: warband.rating, hint: "" },
              {
                label: "Units",
                icon: "units",
                value: warband.unit_count,
                unit: warband.max_units ? `of ${warband.max_units}` : undefined,
                hint: "",
              },
            ]}
          />
          <WarbandRules
            warbandName={warband.name}
            rules={warband.rules.map((rule, index) => ({ id: index, ...rule }))}
            canEdit={false}
          />
          {publicSections(warband).map((section) => (
            <section key={section.title} aria-label={section.title} className="flex flex-col gap-3">
              <h2 className={SECTION_TITLE}>{section.title}</h2>
              <div className="grid grid-cols-1 gap-3 min-[1100px]:grid-cols-2">
                {section.entries.map((entry, index) => (
                  <PublicUnitCard key={index} entry={entry} itemNames={warband.item_names} />
                ))}
              </div>
            </section>
          ))}
        </>
      ) : query.isError ? (
        notShared(query.error) ? (
          <NotShared kind="warband" />
        ) : (
          <p className="m-0 text-[15px] text-text2">Couldn't read this warband. Try again.</p>
        )
      ) : (
        <p className="m-0 text-[15px] text-text2">Loading…</p>
      )}
    </ShareFrame>
  );
}
