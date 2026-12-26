import type { ReactNode } from "react";

import { useCampaignPlayers } from "../../api/campaign-queries";
import CityBackdrop from "./CityBackdrop";

/**
 * A page of the rail's Campaign section (the overview, Scenarios, Encampments, Campaign map) under
 * the city's skyline (William, 24 Dec 2026: "can we have that city background on all campaign
 * section pages"). The city burns while a battle of the campaign's is being fought.
 */
export default function CampaignMasthead({
  campaignId,
  className,
  children,
}: {
  campaignId: number;
  className?: string;
  children: ReactNode;
}) {
  const players = useCampaignPlayers(campaignId).data ?? [];
  return (
    <CityBackdrop burning={players.some((player) => player.battle_fighting)} className={className}>
      {children}
    </CityBackdrop>
  );
}
