import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { CheckboxField } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

import { stillToDoQuery } from "../../api/warband-queries";
import { tickStillToDo } from "../../api/warbands-api";

const label = "text-[10px] font-bold uppercase tracking-[0.12em] text-brass";

/**
 * After the battle's Still to do (William, 1 Dec 2026: "i like the injuries in a still to do with
 * checkbox, it should cover the d100 results as well"): each serious injury result the app leaves
 * to the player, in the server's words, with a Done tick the server keeps with the post battle.
 * Nothing shows while it loads or when nothing is left.
 */
export default function StillToDo({
  campaignId,
  warbandId,
  battleId,
}: {
  campaignId: number;
  warbandId: number;
  battleId: number;
}) {
  const queryClient = useQueryClient();
  const query = stillToDoQuery(campaignId, warbandId, battleId);
  const { data } = useQuery(query);
  const tick = useMutation({
    mutationFn: ({ key, done }: { key: string; done: boolean }) =>
      tickStillToDo(warbandId, battleId, key, done),
    onSuccess: (next) => queryClient.setQueryData(query.queryKey, next),
  });
  if (!data?.rows.length) return null;

  return (
    <div className="flex flex-col border border-border bg-surface">
      <span className={cn(label, "px-2.5 pb-1 pt-2")}>Still to do</span>
      <ul className="m-0 flex list-none flex-col p-0">
        {data.rows.map((row) => (
          <li key={row.key} className="border-t border-line px-2.5 py-2 first:border-t-0">
            <CheckboxField
              checked={row.done}
              disabled={!data.can_tick || tick.isPending}
              onChange={(event) => tick.mutate({ key: row.key, done: event.target.checked })}
              labelClassName="min-h-10 w-full items-start gap-2.5"
            >
              <span className={cn("flex flex-col gap-0.5", row.done && "text-muted-foreground")}>
                <span className="text-[13px] font-semibold text-head">
                  {row.unit} · {row.result}
                </span>
                <span className="text-[13px] leading-relaxed">{row.left}</span>
              </span>
            </CheckboxField>
          </li>
        ))}
      </ul>
      {tick.isError ? (
        <p className="m-0 px-2.5 pb-2 text-[13px] text-danger">That didn&apos;t save. Try again.</p>
      ) : null}
    </div>
  );
}
