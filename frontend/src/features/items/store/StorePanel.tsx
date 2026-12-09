import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { SidePanel } from "@/components/ui/side-panel";
import { Odometer } from "@/components/ui/odometer";
import { useCampaignCapabilities } from "@/features/campaigns/capabilities";
import { useWarbandHireTemplate } from "@/features/warbands/api/warband-template-queries";
import type { TemplateUpgrade } from "@/features/warbands/types/hire-template-types";
import type { HenchmenGroup, Warband, WarbandHero } from "@/features/warbands/types/warband-types";
import { usePurse } from "@/features/warbands/purse";
import { useMediaQuery } from "@/lib/use-media-query";

import { useWhoCan } from "../api/who-can-queries";
import ItemInfo, { useShownItem } from "../components/ItemInfo";
import { hisListFor, hisUpgrades, variantTerms } from "./his-list";
import StoreBasket from "./StoreBasket";
import StoreList from "./StoreList";
import { RecipientChoiceContext, useRecipientChoiceState } from "./recipient-choice";
import { isUpgradeLine, recipientsFor, useStoreBasket } from "./useStoreBasket";

/** Where the store was opened from: a unit (its loadout, Buy again), maybe with an item to get. */
export type StoreOpening = {
  /** The unit's recipient key (`recipientKey`) and name: "Buying for <name>". */
  forUnit?: { key: string; name: string } | null;
  /** Buy again: the item whose row opens, at the campaign's current price. */
  again?: { itemId: number; name: string; price: number | null } | null;
};

type StorePanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: number;
  warband: Pick<Warband, "id" | "name" | "gold">;
  heroes: WarbandHero[];
  henchmenGroups: HenchmenGroup[];
  /** `capabilities.manage_items`: without it the store is only read. */
  canBuy: boolean;
  opening: StoreOpening;
};

/**
 * The store (design E): a drawer on the web, a sheet on a phone. The list of what the campaign
 * sells, each row's acquire form putting items in the basket, the details of the item whose row
 * was clicked above the basket, and the basket with Buy all. Opened
 * from a unit, the header says "Buying for <name>" and that unit's button comes first. The basket
 * is the warband's one (Wargear's Get this item shares it), kept for the session until bought.
 * Whoever may add to the catalogue (Wargear's Add item) gets Add item in the list. On a warband
 * the reader can't buy for (another player's), it is only read: no "Buying for", no gold left and
 * no Add item (William, 1 Dec 2026: "Yes").
 */
export default function StorePanel(props: StorePanelProps) {
  const isMobile = useMediaQuery("(max-width: 960px)");
  const { warband, opening } = props;
  const basket = useStoreBasket(warband.id);
  const recipientChoice = useRecipientChoiceState();
  const firstKey = opening.forUnit?.key ?? null;
  const { heroes, henchmenGroups } = props;
  const recipients = useMemo(
    () => recipientsFor({ heroes, henchmenGroups }, firstKey),
    [firstKey, heroes, henchmenGroups]
  );
  const searchers = heroes.map((hero) => ({
    id: hero.id,
    name: hero.name,
    spent: hero.trading_action === false,
  }));
  const details = useShownItem(props.open);
  const [getRequest, setGetRequest] = useState<{ itemId: number } | null>(null);
  const canAddItem = useCampaignCapabilities(props.campaignId).edit_catalogue && props.canBuy;
  // the weapon materials the server offers this warband, read once the store opens: the warband
  // page mounts it closed, and a cold page shouldn't pay for who-can/ (the e2e request budget)
  const { materials } = useWhoCan(props.campaignId, props.open ? warband.id : null);
  // the template the roster reads ahead: His list for a unit recruited from it, the variant's rare bonus
  const template = useWarbandHireTemplate(props.campaignId, warband.id, props.open).data;
  const his = hisListFor(template, { heroes, henchmenGroups }, firstKey);
  const inBasket = (itemId: number) =>
    basket.lines
      .filter((line) => !isUpgradeLine(line) && line.item.id === itemId)
      .reduce((sum, line) => sum + line.recipient.count, 0);
  const forHero = basket.lines.flatMap((line) =>
    isUpgradeLine(line) && line.recipient.key === firstKey ? [line.upgrade] : []
  );
  const hero = heroes.find((unit) => `heroes:${unit.id}` === firstKey);
  const upgrades = hisUpgrades(template, his, hero, forHero);
  const recipient = recipients.find((entry) => entry.key === firstKey);
  const getUpgrade = (upgrade: TemplateUpgrade, price: number) =>
    recipient &&
    basket.add({
      upgrade: {
        id: upgrade.id,
        name: upgrade.name,
        group: upgrade.group,
        specialId: upgrade.special_id,
      },
      recipient,
      price,
      free: false,
      reason: "",
    });
  const gold = warband.gold ?? 0;
  const left = gold - basket.total;
  const purse = usePurse();
  const buyAll = async () => {
    if (await basket.buyAll()) props.onOpenChange(false);
  };

  return (
    <SidePanel
      open={props.open}
      onOpenChange={props.onOpenChange}
      // on a phone the sheet stays full height whatever a search leaves in the list, so the basket
      // doesn't jump up and down as the player types (William, 22 Nov 2026)
      className="max-[960px]:h-[calc(100dvh-env(safe-area-inset-top,0px))]"
      kicker={
        !props.canBuy
          ? undefined
          : opening.forUnit
            ? `Buying for ${opening.forUnit.name}`
            : isMobile
              ? "Buying"
              : `Buying for ${warband.name}`
      }
      title="Store"
      actions={
        props.canBuy && !isMobile ? (
          <span className="font-display text-[22px] font-semibold text-head">
            {/* a workshop's running cost with the basket (it has no budget), else the gold left */}
            {purse.kind === "cost" ? (
              <>
                <span className="font-sans text-xs font-semibold text-faint">Cost </span>
                <Odometer value={purse.cost + basket.total} />
              </>
            ) : (
              <Odometer value={left} />
            )}{" "}
            <span className="font-sans text-xs font-semibold text-faint">gc</span>
          </span>
        ) : undefined
      }
      dock={
        details.shown ? (
          <ItemInfo
            item={details.shown.item}
            availability={details.shown.availability ?? null}
            onClose={details.close}
            headerAction={
              // William, 7 Dec 2026: "can we have the Get button in there as well next to the x"
              props.canBuy && details.shown.key.startsWith("store:") ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const itemId = details.shown?.item.id;
                    details.close();
                    if (itemId !== undefined) setGetRequest({ itemId });
                  }}
                >
                  Get
                </Button>
              ) : null
            }
          />
        ) : null
      }
      footer={
        props.canBuy ? (
          <StoreBasket
            basket={basket}
            gold={gold}
            isMobile={isMobile}
            onBuyAll={() => void buyAll()}
          />
        ) : undefined
      }
    >
      <RecipientChoiceContext.Provider value={recipientChoice}>
        <StoreList
          key={`${opening.again?.itemId ?? ""}:${firstKey ?? ""}`}
          campaignId={props.campaignId}
          warbandId={warband.id}
          canBuy={props.canBuy}
          canAddItem={canAddItem}
          recipients={recipients}
          firstKey={firstKey}
          searchers={searchers}
          again={opening.again}
          isMobile={isMobile}
          his={his}
          variant={variantTerms(template)}
          materials={materials}
          inBasket={inBasket}
          upgrades={upgrades ? { ...upgrades, onGet: getUpgrade } : null}
          onPick={basket.add}
          isShown={details.isShown}
          onToggleShown={details.toggle}
          getRequest={getRequest}
        />
      </RecipientChoiceContext.Provider>
    </SidePanel>
  );
}
