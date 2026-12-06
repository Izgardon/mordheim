import type { ReactNode } from "react";

import { campaignCapabilities } from "@/features/campaigns/capabilities";
import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import type { Item } from "@/features/items/types/item-types";
import MakeTemplateForWarband from "@/features/warband-templates/components/MakeTemplateForWarband";
import { useMediaQuery } from "@/lib/use-media-query";

import { useWarbandHireTemplate } from "../../api/warband-template-queries";
import type { RecruitKind } from "../../hooks/units/useRecruit";
import { useUnitActions } from "../../hooks/units/useUnitActions";
import type {
  HenchmenGroup,
  WarbandHero,
  WarbandHireling,
  WarbandRosterCounts,
  WarbandTypeBrief,
} from "../../types/warband-types";
import type { SigilName } from "../../heraldry/heraldry";
import { ROSTER_HEROES, ROSTER_SECTIONS } from "../page/warband-layout";
import RecruitForm from "./RecruitForm";
import RosterSection from "./RosterSection";
import UnitCard from "./UnitCard";
import UnitDetails from "./UnitDetails";
import { unitKey, type RosterUnit } from "./unit-view";
import { useRosterCards } from "./useRosterCards";

type RosterSectionsProps = {
  warbandId: number;
  campaign: CampaignSummary | null;
  heroes: WarbandHero[];
  henchmenGroups: HenchmenGroup[];
  hirelings: WarbandHireling[];
  /** The warband's gold and type: a hire from its template tallies against them. */
  gold?: number;
  warbandType?: WarbandTypeBrief | null;
  /** The server's cap counts: one in a hero's place is a hero, a dramatis persona no hired sword. */
  counts?: Pick<WarbandRosterCounts, "hero_count" | "hireling_count">;
  canEdit: boolean;
  canCreateRace: boolean;
  onLoadout: (entry: RosterUnit) => void;
  /** Hire: the hire drawer. */
  onHire: () => void;
  /** The edit form for the unit being edited, rendered inside its open card. */
  renderEdit: (entry: RosterUnit, close: () => void) => ReactNode;
  /** Opens the level-up for a unit with an advance waiting. */
  onAdvance: (entry: RosterUnit) => void;
  /** Buy again on a carried item: the store for that unit with the item open. */
  onBuyAgain: (entry: RosterUnit, item: Item) => void;
  /** The raised banner's sigil, marking each section's heading. */
  sigil?: SigilName | null;
};

/** The roster tab: heroes, henchmen and hired swords as cards in one grid shape (design E). */
export default function RosterSections(props: RosterSectionsProps) {
  const { warbandId, campaign, canEdit } = props;
  const actions = useUnitActions(warbandId);
  // read ahead for Add hero and Add group, so Recruit as is there when they open (the templates plan)
  const hireTemplate = useWarbandHireTemplate(campaign?.id ?? 0, warbandId, canEdit);
  const cards = useRosterCards();
  const phone = useMediaQuery("(max-width: 960px)");

  const heroes: RosterUnit[] = props.heroes.map((unit) => ({ kind: "hero", unit }));
  const groups: RosterUnit[] = props.henchmenGroups.map((unit) => ({
    kind: "henchmen_group",
    unit,
  }));
  const hired: RosterUnit[] = props.hirelings.map((unit) => ({ kind: "hireling", unit }));
  const everyone = [...heroes, ...groups, ...hired];

  const recruitForm = (kind: RecruitKind, list: RosterUnit[]) =>
    canEdit && cards.recruiting === kind ? (
      <RecruitForm
        kind={kind}
        campaignId={campaign?.id ?? 0}
        warbandId={warbandId}
        typeName={props.warbandType?.name ?? ""}
        gold={props.gold ?? 0}
        existingIds={list.map((entry) => entry.unit.id)}
        canCreateRace={props.canCreateRace}
        onCancel={() => cards.setRecruiting(null)}
        onCreated={cards.recruited}
      />
    ) : null;

  const card = (entry: RosterUnit) => {
    const key = unitKey(entry);
    const open = cards.openKey === key;
    const editing = open && cards.editKey === key;
    return (
      <UnitCard
        key={key}
        entry={entry}
        campaign={campaign}
        warbandId={warbandId}
        open={open}
        editing={editing}
        canEdit={canEdit}
        onToggle={() => cards.toggle(key)}
        onEdit={() => cards.startEdit(key)}
        onLoadout={() => props.onLoadout(entry)}
        onRide={(rowId, on) => actions.rideMount(entry, rowId, on)}
        onAdvance={() => props.onAdvance(entry)}
        onTradingAction={(on) => actions.patchUnit(entry, { trading_action: on })}
        onPendingPick={(list) => cards.openAtPick(key, list)}
      >
        {editing ? (
          props.renderEdit(entry, cards.stopEdit)
        ) : open ? (
          <UnitDetails
            entry={entry}
            campaign={campaign}
            canEdit={canEdit}
            others={everyone.filter((other) => unitKey(other) !== key)}
            onXp={(change) => actions.patchUnit(entry, { xp_change: change })}
            onMoveItem={(itemId, to, material) => actions.moveItem(entry, itemId, to, 1, material)}
            onSellItem={(itemId, price, material) =>
              actions.sellItem(entry, itemId, price, 1, material)
            }
            onBuyAgain={(item) => props.onBuyAgain(entry, item)}
            onRide={(rowId, on) => actions.rideMount(entry, rowId, on)}
            onLoadout={() => props.onLoadout(entry)}
            campaignId={campaign?.id ?? 0}
            warbandId={warbandId}
            onPick={(pick) => actions.pickLater(entry, pick)}
            startPick={cards.pickingOn(key)}
          />
        ) : null}
      </UnitCard>
    );
  };

  const maxHeroes = campaign?.max_heroes;
  // beside Add hero while the type has no template (the templates plan, phase 4); kept mounted once
  // made, so the editor it opened stays open; never for a workshop warband made with no list
  const type = props.warbandType;
  const makeTemplate =
    canEdit &&
    type &&
    campaign &&
    campaignCapabilities(campaign).edit_catalogue &&
    hireTemplate.data &&
    !hireTemplate.data.no_list ? (
      <MakeTemplateForWarband
        campaignId={campaign.id}
        warbandType={type}
        hasTemplate={Boolean(hireTemplate.data.template)}
      />
    ) : null;
  const maxHired = campaign?.max_hired_swords;
  const models = props.henchmenGroups.reduce((sum, group) => sum + group.henchmen.length, 0);
  const groupCount = `${groups.length} ${groups.length === 1 ? "group" : "groups"}`;

  return (
    <div className={ROSTER_SECTIONS}>
      <RosterSection
        title="Heroes"
        meta={`${props.counts?.hero_count ?? heroes.length}${maxHeroes ? ` of ${maxHeroes}` : ""}`}
        add={canEdit ? "Add hero" : undefined}
        phone={phone}
        sigil={props.sigil}
        onAdd={() => cards.setRecruiting("hero")}
        form={recruitForm("hero", heroes)}
        extra={makeTemplate}
      >
        <div className={ROSTER_HEROES}>{heroes.map((entry) => card(entry))}</div>
      </RosterSection>
      <RosterSection
        title="Henchmen"
        // a phone says how many groups only (William, 25 Nov 2026)
        meta={phone ? groupCount : `${groupCount} · ${models} models`}
        add={canEdit ? "Add group" : undefined}
        addName="Add henchmen group"
        phone={phone}
        sigil={props.sigil}
        divided
        onAdd={() => cards.setRecruiting("henchmen_group")}
        form={recruitForm("henchmen_group", groups)}
      >
        {/* cards in the heroes' grid (William, 7 Nov 2026: "henchmen card blocks same as hero/hs
            not full width on warband page") */}
        <div className={ROSTER_HEROES}>{groups.map((entry) => card(entry))}</div>
      </RosterSection>
      <RosterSection
        title="Hired swords"
        meta={`${props.counts?.hireling_count ?? hired.length}${maxHired ? ` of ${maxHired}` : ""}`}
        add={canEdit ? "Hire" : undefined}
        addName="Hire a hired sword"
        phone={phone}
        sigil={props.sigil}
        divided
        onAdd={props.onHire}
      >
        {/* cards in the heroes' grid (William: "make hired sword cards on web the same as hero
            cards in terms of shape, rather than full width") */}
        <div className={ROSTER_HEROES}>{hired.map((entry) => card(entry))}</div>
      </RosterSection>
    </div>
  );
}
