import { useState } from "react";

import { Button } from "@/components/ui/button";
import { battleNumberLabel } from "@/features/battles/utils/battle-number";

import { useCampaignBattleHistory } from "../../api/campaign-queries";
import type { CampaignBattleHistoryEntry } from "../../types/campaign-types";
import { ChangeResultSheet } from "./ChangeResultSheet";
import { FormError, SettingsCard } from "./settings-ui";
import { SettingsRowsLoading } from "./SettingsSkeleton";

/** How many ended battles show before Show all. */
const FIRST = 5;

/** "Monks won" or "No winner", from the names the history gives. */
function winnersLine(entry: CampaignBattleHistoryEntry) {
  return entry.winners.length ? `${entry.winners.join(", ")} won` : "No winner";
}

function EndedBattleRow({
  entry,
  onChange,
}: {
  entry: CampaignBattleHistoryEntry;
  onChange: () => void;
}) {
  const title = battleNumberLabel(entry.number) || entry.scenario || `Battle #${entry.id}`;
  const details = [entry.number ? entry.scenario : "", entry.date].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-3 first:border-t-0">
      <div className="flex min-w-[180px] flex-1 flex-col gap-0.5">
        <span className="font-display text-[17px] font-semibold text-head">{title}</span>
        <span className="text-[13px] text-text2">
          {details ? `${details} · ` : ""}
          <span className="font-bold text-ink">{winnersLine(entry)}</span>
        </span>
      </div>
      <Button size="sm" variant="secondary" onClick={onChange}>
        Change result
      </Button>
    </li>
  );
}

/**
 * Settings → Battles' ended battles, newest first, each with Change result (William, 29 Nov
 * 2026: "Yes in settings page changing a result would be helpful"): the campaign's owner and
 * admins only (`capabilities.change_results`), as the server enforces.
 */
export default function EndedBattles({ campaignId }: { campaignId: number }) {
  const history = useCampaignBattleHistory(campaignId);
  const [showAll, setShowAll] = useState(false);
  const [changing, setChanging] = useState<number | null>(null);
  const battles = history.data ?? [];
  const shown = showAll ? battles : battles.slice(0, FIRST);

  return (
    <SettingsCard title="Ended battles">
      <FormError message={history.error ? "Couldn't load the ended battles." : ""} />
      {history.isPending ? (
        <SettingsRowsLoading label="Loading the ended battles" rows={2} />
      ) : battles.length === 0 ? (
        <p className="m-0 text-sm text-text2">No ended battles.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {shown.map((entry) => (
            <EndedBattleRow key={entry.id} entry={entry} onChange={() => setChanging(entry.id)} />
          ))}
        </ul>
      )}
      {battles.length > FIRST && !showAll ? (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => setShowAll(true)}
        >
          Show all {battles.length}
        </Button>
      ) : null}
      <ChangeResultSheet
        campaignId={campaignId}
        battleId={changing}
        onClose={() => setChanging(null)}
      />
    </SettingsCard>
  );
}
