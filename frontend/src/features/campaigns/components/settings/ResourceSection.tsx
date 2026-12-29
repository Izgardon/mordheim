import type { CampaignSummary } from "../../types/campaign-types";
import DefaultResource from "./DefaultResource";
import SettingsDisclosure from "./SettingsDisclosure";
import WyrdstonePrices from "./WyrdstonePrices";

/**
 * Settings → Rules → Main resource (`edit_settings`): the default resource's name and its sell
 * prices. A published campaign that names the resource (Cargo in Marienburg) greys the name and
 * still lets it be changed, as every control a preset sets (William, 29 Dec 2026: "resource name
 * should still be changeable in that section").
 */
export default function ResourceSection({ campaign }: { campaign: CampaignSummary }) {
  const name = campaign.default_resource_name?.trim() || "Wyrdstone";
  return (
    <SettingsDisclosure title="Main resource" summary={`${name} and its sell prices`}>
      <DefaultResource campaign={campaign} />
      <WyrdstonePrices campaign={campaign} />
    </SettingsDisclosure>
  );
}
