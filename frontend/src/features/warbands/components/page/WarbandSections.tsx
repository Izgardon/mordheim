import type { ReactNode } from "react";

import { accoladesOn } from "@/features/accolades/accolade-view";
import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import type { Item } from "@/features/items/types/item-types";

import { heraldryOf } from "../../heraldry/heraldry";
import type { useWarbandSheet } from "../../hooks/warband/useWarbandSheet";
import type { Warband } from "../../types/warband-types";
import EditUnitForm from "../roster/EditUnitForm";
import RosterSections from "../roster/RosterSections";
import type { RosterUnit } from "../roster/unit-view";
import BattlesTab from "../battles/BattlesTab";
import FallenTab from "../fallen/FallenTab";
import HealthCheck from "../health/HealthCheck";
import WarbandEncampments from "../encampments/WarbandEncampments";
import WarbandRules from "../rules/WarbandRules";
import WarbandInfo from "./WarbandInfo";
import WarbandTabs, { type WarbandTab } from "./WarbandTabs";
import { BackstoryTab, LogTab } from "./StoryAndLogTabs";
import TreasuryTab from "./TreasuryTab";

/** A workshop's warband is its roster and backstory (apps/workshop). */
const WORKSHOP_TABS: readonly WarbandTab[] = ["Roster", "Backstory"];

type WarbandSectionsProps = {
  campaignId: number;
  campaign: CampaignSummary | null;
  warband: Warband;
  sheet: ReturnType<typeof useWarbandSheet>;
  canEdit: boolean;
  onLoadout: (entry: RosterUnit) => void;
  onHire: () => void;
  onAdvance: (entry: RosterUnit) => void;
  onBuyAgain: (entry: RosterUnit, item: Item) => void;
  /** A workshop's warband's Settings (its most warriors), which its health check leads to. */
  onSettings?: () => void;
  /**
   * What opens the Roster tab, above the health check: a phone's post battle (William, 5 Dec
   * 2026: "on mobile the post game expanded box should live underneath the title and be the first
   * thing in the roster section").
   */
  rosterTop?: ReactNode;
};

/**
 * The warband page's tabs and what each holds (William, 20 Nov 2026: the tab bar sits under the
 * warband's name, and the stats, resources, plot and rules it used to sit under are the top of the
 * **Roster** tab, so Treasury, Battles, Backstory, Fallen and Log open with nothing above them). A
 * workshop's warband has its cost for its gold, and no Treasury, Battles, Fallen, Log, resources,
 * plot or encampments.
 */
export default function WarbandSections(props: WarbandSectionsProps) {
  const { campaignId, campaign, warband, sheet, canEdit } = props;
  const { capabilities } = sheet;
  const warbandId = warband.id;

  const workshop = sheet.workshop;
  return (
    <WarbandTabs
      tabs={workshop ? WORKSHOP_TABS : undefined}
      render={(tab, show) =>
        tab === "Roster" ? (
          <div className="flex flex-col gap-6">
            {props.rosterTop}
            {canEdit ? (
              <HealthCheck
                warbandId={warbandId}
                lines={sheet.health}
                settingsPath={
                  workshop ? undefined : `/campaigns/${campaignId}/settings?section=warband`
                }
                onSettings={workshop ? props.onSettings : undefined}
              />
            ) : null}
            <WarbandInfo
              campaignId={campaignId}
              warband={warband}
              plot={campaign?.enable_campaign_points && !workshop ? sheet.plot : undefined}
              workshop={workshop}
              heroes={sheet.heroes}
              hirelings={sheet.hirelings}
              henchmenGroups={sheet.henchmenGroups}
              canEdit={canEdit}
              pricing={{ table: campaign?.wyrdstone_prices, band: warband.size_band ?? 0 }}
              onTreasury={() => show("Treasury")}
            >
              <WarbandRules
                campaignId={campaignId}
                warbandId={warbandId}
                warbandName={warband.name}
                rules={sheet.rules}
                canEdit={canEdit}
              />
              {workshop ? null : (
                <WarbandEncampments campaignId={campaignId} encampments={sheet.encampments} />
              )}
            </WarbandInfo>
            <RosterSections
              warbandId={warbandId}
              campaign={campaign}
              heroes={sheet.heroes}
              henchmenGroups={sheet.henchmenGroups}
              hirelings={sheet.hirelings}
              counts={{ hero_count: warband.hero_count, hireling_count: warband.hireling_count }}
              gold={warband.gold ?? 0}
              warbandType={warband.warband_type}
              canEdit={canEdit}
              canCreateRace={capabilities.edit_catalogue}
              onLoadout={props.onLoadout}
              onHire={props.onHire}
              onAdvance={props.onAdvance}
              onBuyAgain={props.onBuyAgain}
              sigil={heraldryOf(warband)?.sigil}
              renderEdit={(entry, close) => (
                <EditUnitForm
                  entry={entry}
                  campaign={campaign}
                  campaignId={campaignId}
                  warbandId={warbandId}
                  canCreateRace={capabilities.edit_catalogue}
                  onAddItem={() => props.onLoadout(entry)}
                  onClose={close}
                />
              )}
            />
          </div>
        ) : tab === "Treasury" ? (
          <TreasuryTab campaignId={campaignId} warbandId={warbandId} canEdit={canEdit} />
        ) : tab === "Battles" ? (
          <BattlesTab campaignId={campaignId} warbandId={warbandId} />
        ) : tab === "Backstory" ? (
          <BackstoryTab
            warband={warband}
            canEdit={capabilities.edit_backstory}
            onWarbandUpdated={sheet.mergeWarband}
          />
        ) : tab === "Log" ? (
          <LogTab campaignId={campaignId} warbandId={warbandId} />
        ) : (
          <FallenTab
            campaignId={campaignId}
            warbandId={warbandId}
            accolades={accoladesOn(campaign)}
          />
        )
      }
    />
  );
}
