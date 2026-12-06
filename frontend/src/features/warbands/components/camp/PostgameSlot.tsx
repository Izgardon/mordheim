import type { ReactNode } from "react";

import { usePostgameBattle, type PostgameBattle } from "@/features/battles/hooks/usePostgameBattle";
import type { BattleParticipant, BattleState } from "@/features/battles/types/battle-types";

import AfterBattle from "./AfterBattle";
import CampAside from "./CampAside";
import type { PostgameSlotProps } from "./camp-types";
import { useCampState, useFoundPostgame } from "./use-camp";

/** Camp and After the battle sit in the web's sidebar beside the roster; on a phone atop the Roster tab. */
const inAside = (props: PostgameSlotProps, node: ReactNode) =>
  props.isMobile ? (
    node
  ) : (
    <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-6">{node}</aside>
  );

function OpenDraft({
  props,
  battle,
  battleState,
  me,
}: {
  props: PostgameSlotProps;
  battle: PostgameBattle;
  battleState: BattleState;
  me: BattleParticipant;
}) {
  const camp = useCampState(props, battle, battleState, me);
  if (!camp) return null;
  const open = { ...camp, ...props };
  return inAside(props, camp.done ? <AfterBattle camp={open} /> : <CampAside camp={open} />);
}

function Loaded({ props, battleId }: { props: PostgameSlotProps; battleId: number }) {
  const battle = usePostgameBattle(props.campaignId, battleId);
  const { battleState, participant } = battle;
  if (!battleState || !participant || !battle.roster) return null;
  return <OpenDraft props={props} battle={battle} battleState={battleState} me={participant} />;
}

/**
 * The warband page's camp (design E): beside the roster on the web, the post-game card on a
 * phone, or, once the Aftermath's three steps are done, After the battle (the exploration result
 * and camp as a checklist). The web's steps sit in the top bar (`PostgameTopBar`), which reads the
 * same cached battle and draft.
 */
export default function PostgameSlot(props: PostgameSlotProps) {
  const battleId = useFoundPostgame(props);
  return battleId ? <Loaded props={props} battleId={battleId} /> : null;
}
