import type {
  BattleCapabilities,
  BattleParticipant,
  BattleState,
} from "@/features/battles/types/battle-types";

const creatorLabel = ({ battle, participants }: BattleState) =>
  participants.find((participant) => participant.user.id === battle.created_by_user_id)?.user
    .label ?? "Another player";

/**
 * What the prebattle page offers you, from the battle, your row, what is in flight and the
 * server's capabilities (start, cancel); without capabilities, the creator's own rules.
 */
export function prebattleFlags({
  battleState,
  capabilities,
  currentParticipant,
  userId,
  isOwnSelected,
  isUpdatingReady,
  isSavingConfig,
  isStartingBattle,
  gameStartWarning = null,
}: {
  battleState: BattleState;
  capabilities: BattleCapabilities | null;
  currentParticipant: BattleParticipant | null;
  userId: number | undefined;
  isOwnSelected: boolean;
  isUpdatingReady: boolean;
  isSavingConfig: boolean;
  isStartingBattle: boolean;
  /** The game's charts not rolled yet ("Weather hasn't been rolled."), which Start warns of. */
  gameStartWarning?: string | null;
}) {
  const { status } = battleState.battle;
  const { participants } = battleState;
  const currentUserReady = currentParticipant?.status === "ready";
  const allParticipantsReady =
    participants.length > 0 && participants.every((participant) => participant.status === "ready");
  // those still in the battle, as "2 of 2 ready" counts them
  const stillIn = participants.filter(
    (participant) =>
      participant.status !== "declined" && participant.status !== "canceled_prebattle"
  );
  const everyoneReady =
    stillIn.length > 0 && stillIn.every((participant) => participant.status === "ready");
  const invitePending = status === "inviting";
  const canAcceptInvite = invitePending && currentParticipant?.status === "invited";
  const waitingForOthers = invitePending && currentParticipant?.status === "accepted";
  const isBattleCreator = battleState.battle.created_by_user_id === userId;
  const mayStart = capabilities
    ? capabilities.start
    : isBattleCreator && allParticipantsReady && status === "prebattle";

  return {
    currentUserReady,
    allParticipantsReady,
    // the line under the title once you are ready
    readyLine: !currentUserReady
      ? null
      : everyoneReady
        ? "Everyone is ready."
        : "You're ready. Waiting for the others.",
    invitePending,
    canAcceptInvite,
    waitingForOthers,
    isBattleCreator,
    canDeclineInvite: invitePending && !isBattleCreator && (canAcceptInvite || waitingForOthers),
    canCreatorCancelBattle: capabilities
      ? capabilities.cancel
      : isBattleCreator && (status === "inviting" || status === "prebattle"),
    // The creator sees Start (greyed out until everyone is ready), and so does anyone else the
    // server lets start (decision 4: any participant, after a confirm).
    showStart: isBattleCreator || mayStart,
    // warned, never refused, of the game's rolls not made (William, 10 Dec 2026)
    startQuestion: [
      gameStartWarning,
      isBattleCreator
        ? gameStartWarning
          ? "Start anyway?"
          : "All participants are ready. Start the battle now?"
        : `${creatorLabel(battleState)} created this battle. Start it anyway?`,
    ]
      .filter(Boolean)
      .join(" "),
    startConfirmText: gameStartWarning ? "Start anyway" : "Start battle",
    // a roll on the game's charts, by anyone still in the pre-battle
    canRollCharts: Boolean(
      currentParticipant &&
        status === "prebattle" &&
        currentParticipant.status !== "declined" &&
        currentParticipant.status !== "canceled_prebattle"
    ),
    canEditOwnConfig: Boolean(
      isOwnSelected &&
        currentParticipant &&
        !currentUserReady &&
        !isUpdatingReady &&
        !isSavingConfig &&
        status === "prebattle"
    ),
    readyDisabled:
      invitePending ||
      isUpdatingReady ||
      status !== "prebattle" ||
      !currentParticipant ||
      currentParticipant.status === "accepted" ||
      currentParticipant.status === "canceled_prebattle",
    startDisabled: !mayStart || isStartingBattle,
  };
}
