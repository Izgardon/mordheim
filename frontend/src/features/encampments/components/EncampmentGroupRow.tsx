import { Button } from "@/components/ui/button";
import { ChipLabel } from "@/components/ui/chip";
import { NestedList, NestedRow } from "@/components/ui/nested-list";
import { ReferenceRow, rowDomId } from "@/features/reference/ReferenceList";

import { encampmentCount, holdingLine } from "../encampment-filter";
import type { CampaignEncampment, EncampmentGroup, EncampmentTaker } from "../types";
import EncampmentDetail from "./EncampmentDetail";

/** What a group's row offers, each where the server's `capabilities` allow it. */
export type GroupManage = {
  editGroup: (group: EncampmentGroup) => void;
  removeGroup: (group: EncampmentGroup) => void;
  addEncampment: (group: EncampmentGroup) => void;
  editEncampment: (encampment: CampaignEncampment) => void;
  removeEncampment: (encampment: CampaignEncampment) => void;
};

/** An encampment's name, with Fortified beside it where it is. */
function NameOf({ camp }: { camp: CampaignEncampment }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {camp.name}
      {camp.fortified ? <ChipLabel className="min-h-[22px] px-2">Fortified</ChipLabel> : null}
    </span>
  );
}

/** One group: open, its description, then its encampments in its well, each a row of its own. */
export default function EncampmentGroupRow({
  campaignId,
  group,
  takers,
  open,
  onToggle,
  isOpen,
  onToggleCamp,
  manage,
}: {
  campaignId: number;
  group: EncampmentGroup;
  takers: EncampmentTaker[];
  open: boolean;
  onToggle: () => void;
  isOpen: (id: number) => boolean;
  onToggleCamp: (id: number) => void;
  manage?: GroupManage | null;
}) {
  return (
    <ReferenceRow
      id={`g${group.id}`}
      open={open}
      onToggle={onToggle}
      name={group.name}
      sub={encampmentCount(group)}
    >
      <div className="flex flex-col gap-3">
        {group.description ? (
          <p className="m-0 whitespace-pre-line text-sm text-text2">{group.description}</p>
        ) : null}
        {manage && (group.capabilities.add || group.capabilities.edit) ? (
          <div className="flex flex-wrap gap-2">
            {group.capabilities.add ? (
              <Button size="sm" variant="secondary" onClick={() => manage.addEncampment(group)}>
                Add encampment
              </Button>
            ) : null}
            {group.capabilities.edit ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => manage.editGroup(group)}>
                  Edit group
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-danger"
                  onClick={() => manage.removeGroup(group)}
                >
                  Remove group
                </Button>
              </>
            ) : null}
          </div>
        ) : null}
        {group.encampments.length ? (
          <NestedList label={`${group.name} encampments`}>
            {group.encampments.map((camp) => (
              <NestedRow
                key={camp.id}
                id={rowDomId(`e${camp.id}`)}
                open={isOpen(camp.id)}
                onToggle={() => onToggleCamp(camp.id)}
                name={<NameOf camp={camp} />}
                sub={holdingLine(camp)}
              >
                <EncampmentDetail
                  campaignId={campaignId}
                  encampment={camp}
                  takers={takers}
                  actions={
                    manage && camp.capabilities.edit ? (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => manage.editEncampment(camp)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-danger"
                          onClick={() => manage.removeEncampment(camp)}
                        >
                          Remove
                        </Button>
                      </>
                    ) : null
                  }
                />
              </NestedRow>
            ))}
          </NestedList>
        ) : null}
      </div>
    </ReferenceRow>
  );
}
