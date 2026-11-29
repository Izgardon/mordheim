import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { NumberInput } from "@/components/ui/number-input";
import { Button } from "@/components/ui/button";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { getErrorMessage } from "@/lib/get-error-message";
import { useRequestKey } from "@/lib/request-key";

import { isWarbandQuery, useWarbandCacheUpdate } from "../../api/warband-cache";
import { unitApi, type UnitBatch } from "../../units/unit-api";
import MemberNames, { useMemberNames } from "../recruit/MemberNames";
import { useOpenInEdit } from "../roster/useRosterCards";
import {
  GroupMembers,
  livingMembers,
  RecruitInto,
  VeteranXp,
  veteranGroups,
} from "./CampRecruitParts";
import type { OpenCamp } from "./camp-types";

type Props = { camp: OpenCamp; open: boolean; onClose: () => void };

/**
 * Camp's Veterans: recruits who join one of the warband's henchmen groups (William, 29 Nov 2026:
 * "should not be able to create new groups here, should only be able to add to groups"). Each
 * opening starts afresh, so nothing typed before comes back as a name.
 */
export default function VeteransDialog(props: Props) {
  const [round, setRound] = useState(0);
  const [wasOpen, setWasOpen] = useState(props.open);
  if (props.open !== wasOpen) {
    setWasOpen(props.open);
    if (props.open) setRound(round + 1);
  }
  return <VeteransSheet key={round} {...props} />;
}

/**
 * The group's living members as names, then the recruits Add new brings, each blank and named
 * before Recruit ("it should be clear and intentional"). Each joins at the group's XP, out of the
 * veterans' pool, at a cost per model; going over the pool or the group's size warns, never stops.
 */
function VeteransSheet({ camp, open, onClose }: Props) {
  const updateCache = useWarbandCacheUpdate();
  const queryClient = useQueryClient();
  const openInEdit = useOpenInEdit();
  const groups = veteranGroups(camp.groups);
  const [into, setInto] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [cost, setCost] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const requestKey = useRequestKey();
  const record = camp.draft.camp ?? {};
  const vet = record.veterans ?? { dice: [0, 0], spent: 0 };
  const total = vet.dice[0] + vet.dice[1];
  const group = groups.find((entry) => entry.id === into);
  const living = group ? livingMembers(group) : [];
  const each = Number(group?.xp ?? 0);
  const recruits = useMemberNames(count);
  const left = total - vet.spent - each * count;
  const price = cost ?? String(group?.hire_cost ?? group?.price ?? 0);

  const recruit = async () => {
    if (!group || !recruits.ready()) return;
    setSaving(true);
    const names = recruits.names.map((recruitName) => recruitName.trim());
    const gc = Number(price) || 0;
    try {
      const batch: UnitBatch<"henchmen_group"> = {
        update: [
          {
            id: group.id,
            updated_at: group.updated_at,
            henchmen: [
              ...living.map(({ id }) => ({ id })),
              ...names.map((recruitName) => ({ name: recruitName, cost: gc })),
            ] as never,
          },
        ],
      };
      // keyed, so a retry after a lost answer hires the veterans once
      const result = await unitApi("henchmen_group").batch(
        camp.warbandId,
        batch,
        requestKey.keyFor(batch)
      );
      requestKey.done();
      updateCache(camp.warbandId, { henchmenGroups: result.units, summary: result.summary });
      void queryClient.invalidateQueries({ predicate: isWarbandQuery(camp.warbandId, "template") });
      await camp.save({
        ...camp.draft,
        camp: {
          ...record,
          veterans: { ...vet, spent: vet.spent + each * names.length },
          recruited: [
            ...(record.recruited ?? []),
            { group: group.name, count: names.length, xp: each },
          ],
        },
      });
      onClose();
      openInEdit("henchmen_group", group.id);
    } catch (error) {
      toast.error("Couldn't recruit.", { description: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onOpenChange={(next) => (next ? null : onClose())}
      kicker="Camp · veterans"
      title="Recruit henchmen"
      className="max-w-[640px]"
      footer={
        <div className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2">
          <Button variant="secondary" className="min-h-12" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="min-h-12"
            disabled={saving || !group || !count}
            onClick={() => void recruit()}
          >
            Recruit
          </Button>
        </div>
      }
    >
      {groups.length ? (
        <RecruitInto
          groups={groups}
          into={into}
          onInto={(id) => {
            setInto(id);
            setCost(null);
          }}
        />
      ) : (
        <p className="m-0 text-sm text-muted-foreground">No henchmen group to join.</p>
      )}
      {group ? (
        <>
          <GroupMembers group={group} />
          <MemberNames
            field={recruits}
            label="Recruit"
            onRemove={(index) => {
              recruits.removeAt(index);
              setCount(count - 1);
            }}
          />
          {living.length + count > (group.max_size ?? 5) ? (
            <p className="m-0 text-xs text-danger">
              That takes the group over its size of {group.max_size ?? 5}.
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCount(count + 1)}
              className="min-h-9 border border-dashed border-strong px-3 text-[13px] font-bold text-accent-text"
            >
              Add new
            </button>
            <label className="ml-auto flex items-center gap-2 text-xs font-bold text-muted-foreground">
              Each costs
              <NumberInput
                compact
                inputSize="sm"
                className="w-[70px] font-mono"
                value={price}
                onChange={(e) => setCost(e.target.value)}
              />
              gc
            </label>
          </div>
          <VeteranXp left={left} total={total} each={each} />
        </>
      ) : null}
    </ModalSheet>
  );
}
