import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/get-error-message";

import { useWarbandCacheUpdate } from "../../api/warband-cache";
import { talentSkillListsQuery } from "../../api/warbands-henchmen";
import { promoteHenchman } from "../../hooks/units/promote-henchman";
import type { HenchmenGroup, WarbandHero } from "../../types/warband-types";
import { buildHenchmenOptions } from "../../utils/levelup-utils";
import { toastServerWarnings } from "../../utils/server-warnings";
import { NO_TALENT_PICK, type TalentPick } from "./talent-pick";
import TalentPicker from "./TalentPicker";

/**
 * The lad's got talent (a henchmen roll of 10–12; William: "after rolling you should see the
 * henchmen names and then click a henchman then lock in promote"): the member who joins the
 * heroes, the skill lists he takes from the heroes' (William, 27 Nov 2026) and, at the hero cap,
 * a hero to dismiss to make room. Promote makes him a hero with an
 * advance to take later on his card ("we dont then level up that new hero then and there"); the
 * group keeps its level-up, so the dialog then offers its roll again (`onPromoted`).
 */
export default function LadsGotTalent({
  group,
  campaignId,
  warbandId,
  heroes,
  maxHeroes,
  onPromoted,
}: {
  group: HenchmenGroup;
  campaignId: number;
  warbandId: number;
  heroes: WarbandHero[];
  maxHeroes: number | null;
  /** Promoted: `groupLeft` when he was its last member, so there is no roll left to make. */
  onPromoted: (groupLeft: boolean) => void;
}) {
  const updateCache = useWarbandCacheUpdate();
  const members = buildHenchmenOptions({
    ...group,
    henchmen: group.henchmen.filter((member) => !member.dead),
  });
  const [pick, setPick] = useState<TalentPick>(NO_TALENT_PICK);
  const { memberId, dismissId, lists } = pick;
  const [saving, setSaving] = useState(false);
  const offer = useQuery(talentSkillListsQuery(campaignId, warbandId, group.id));
  const wanted = offer.data?.pick ?? 0;
  const atCap = maxHeroes !== null && heroes.length >= maxHeroes;
  const chosen = members.find((member) => member.id === memberId);
  const listsReady = !offer.isLoading && lists.length >= wanted;

  const promote = async () => {
    if (!memberId) return;
    setSaving(true);
    try {
      const result = await promoteHenchman({
        warbandId,
        group,
        selectedHenchmanId: memberId,
        skillLists: lists,
        ...(atCap && dismissId !== null ? { dismissHeroId: dismissId } : {}),
      });
      if (result === "not-found") throw new Error("That henchman has left the group.");
      updateCache(warbandId, {
        heroes: [result.hero],
        henchmenGroups: result.group ? [result.group] : [],
        removedHenchmenGroupIds: result.group ? [] : [group.id],
        removedHeroIds: atCap && dismissId !== null ? [dismissId] : [],
        summary: result.summary,
      });
      toast.success(
        `${result.hero.name ?? "The new hero"} joins the heroes, with an advance to take.`
      );
      toastServerWarnings(result.warnings);
      onPromoted(result.group === null);
    } catch (error) {
      toast.error("The promotion didn't save.", { description: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 border border-accent-line bg-panel p-3">
      <p className="m-0 font-display text-lg font-semibold text-head">The lad&apos;s got talent</p>
      <TalentPicker
        group={group}
        campaignId={campaignId}
        warbandId={warbandId}
        heroes={heroes}
        maxHeroes={maxHeroes}
        value={pick}
        onChange={setPick}
      />
      <Button disabled={!chosen || !listsReady || saving} onClick={() => void promote()}>
        {!chosen
          ? "Pick who joins the heroes"
          : listsReady
            ? `Promote ${chosen.label}`
            : `Pick ${wanted} skill list${wanted === 1 ? "" : "s"}`}
      </Button>
    </div>
  );
}
