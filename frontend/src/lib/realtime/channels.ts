import { useChannel } from "./use-channel";

/** Typed wrappers for the app's private channels (names and events match the backend). */

export type NotificationMessage = {
  type: string;
  payload?: unknown;
};

export type TradeEventMessage = {
  type: string;
  payload?: unknown;
};

export type BattleEventMessage = {
  type: string;
  payload?: unknown;
};

export type ChatMessage = {
  id: number;
  campaign_id: number;
  user_id: number | null;
  username: string;
  body: string;
  created_at: string;
  removed_at?: string | null;
  removed_by?: "admin" | "author" | null;
};

/** `chat.removed`: an owner or admin removed a message (decision 8, CAMP-NEW-06). */
export type ChatRemoval = {
  id: number;
  campaign_id: number;
  removed_at: string;
  removed_by: "admin" | "author";
};

/** `campaign.updated` and friends on `private-campaign-{id}-events` (CAMP-NEW-07). */
export type CampaignEventMessage = Record<string, unknown>;

/**
 * `catalogue.changed` on the same channel (BUG-80): another member wrote one of the campaign's
 * catalogue lists. `kind` is the server's name for it ("items", "hired_swords", ...).
 */
export type CatalogueChange = { kind: string };

/**
 * `warband.changed` on the same channel: another member changed what a warband's page shows (a
 * companion switched, creatures recruited or sent back to their item).
 */
export type WarbandChange = { warband_id: number };

const hasType = (data: unknown): data is { type: string } =>
  Boolean(data && typeof data === "object" && (data as { type?: unknown }).type);

/** Notifications for the signed-in user (invites, trade requests, battle results). */
export function useUserNotifications(
  userId: number | null,
  handler: (message: NotificationMessage) => void
) {
  useChannel<unknown>(
    userId ? `private-user-${userId}-notifications` : null,
    "notification",
    (data) => {
      if (hasType(data)) handler(data);
    }
  );
}

export function useCampaignChatMessages(
  campaignId: number | null,
  handler: (message: ChatMessage) => void
) {
  useChannel<unknown>(
    campaignId ? `private-campaign-${campaignId}-chat` : null,
    "chat.message",
    (data) => {
      if (data && typeof data === "object" && (data as { id?: unknown }).id) {
        handler(data as ChatMessage);
      }
    }
  );
}

export function useCampaignChatRemovals(
  campaignId: number | null,
  handler: (removal: ChatRemoval) => void
) {
  useChannel<unknown>(
    campaignId ? `private-campaign-${campaignId}-chat` : null,
    "chat.removed",
    (data) => {
      if (data && typeof data === "object" && (data as { id?: unknown }).id) {
        handler(data as ChatRemoval);
      }
    }
  );
}

/** `campaign.updated` on the campaign's events channel (members only, CAMP-NEW-07). */
export function useCampaignUpdates(
  campaignId: number | null,
  handler: (campaign: CampaignEventMessage) => void
) {
  useChannel<unknown>(
    campaignId ? `private-campaign-${campaignId}-events` : null,
    "campaign.updated",
    (data) => {
      if (data && typeof data === "object" && (data as { id?: unknown }).id) {
        handler(data as CampaignEventMessage);
      }
    }
  );
}

/** `catalogue.changed` on the campaign's events channel (BUG-80). */
export function useCampaignCatalogueChanges(
  campaignId: number | null,
  handler: (change: CatalogueChange) => void
) {
  useChannel<unknown>(
    campaignId ? `private-campaign-${campaignId}-events` : null,
    "catalogue.changed",
    (data) => {
      const kind = data && typeof data === "object" ? (data as { kind?: unknown }).kind : null;
      if (typeof kind === "string" && kind) {
        handler({ kind });
      }
    }
  );
}

/** `warband.changed` on the campaign's events channel. */
export function useCampaignWarbandChanges(
  campaignId: number | null,
  handler: (change: WarbandChange) => void
) {
  useChannel<unknown>(
    campaignId ? `private-campaign-${campaignId}-events` : null,
    "warband.changed",
    (data) => {
      const id =
        data && typeof data === "object" ? (data as { warband_id?: unknown }).warband_id : null;
      if (typeof id === "number" && id > 0) {
        handler({ warband_id: id });
      }
    }
  );
}

/**
 * `encampments.changed` on the campaign's events channel: an encampment taken, razed or given up,
 * or a group or encampment written. It names nothing: the list is read whole, and each row's
 * capabilities are its reader's own.
 */
export function useCampaignEncampmentChanges(campaignId: number | null, handler: () => void) {
  useChannel<unknown>(
    campaignId ? `private-campaign-${campaignId}-events` : null,
    "encampments.changed",
    () => handler()
  );
}

/**
 * `map.changed` on the campaign's events channel: a district moved, written, taken or given up, a
 * road made or taken off, or the picture changed. It names nothing, as `encampments.changed`.
 */
export function useCampaignMapChanges(campaignId: number | null, handler: () => void) {
  useChannel<unknown>(
    campaignId ? `private-campaign-${campaignId}-events` : null,
    "map.changed",
    () => handler()
  );
}

/**
 * `bounty.changed` on the campaign's events channel: a bounty posted, claimed, answered, paid or
 * withdrawn, as the bounty now stands (nothing of any reader's own in it).
 */
export function useCampaignBountyChanges(
  campaignId: number | null,
  handler: (bounty: CampaignEventMessage) => void
) {
  useChannel<unknown>(
    campaignId ? `private-campaign-${campaignId}-events` : null,
    "bounty.changed",
    (data) => {
      if (data && typeof data === "object" && (data as { id?: unknown }).id) {
        handler(data as CampaignEventMessage);
      }
    }
  );
}

/**
 * `dice.rolled` on the campaign's events channel: another member's roll of the table's dice roller,
 * as its log line holds it, with the server's names for the warband and its player.
 */
export type DiceRolled = {
  warband_id: number;
  warband: string;
  player: string;
  dice: string;
  rolls: number[];
  total: number;
  reason: string;
  dice_color: string | null;
};

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** The roll an event carries, or null for one that doesn't read as a roll. */
export function diceRolledOf(data: unknown): DiceRolled | null {
  if (!data || typeof data !== "object") return null;
  const roll = data as Record<string, unknown>;
  const rolls = roll.rolls;
  if (typeof roll.warband_id !== "number" || typeof roll.dice !== "string") return null;
  if (!Array.isArray(rolls) || !rolls.every((face) => Number.isInteger(face))) return null;
  if (!Number.isInteger(roll.total)) return null;
  return {
    warband_id: roll.warband_id,
    warband: text(roll.warband),
    player: text(roll.player),
    dice: roll.dice,
    rolls: rolls as number[],
    total: roll.total as number,
    reason: text(roll.reason),
    dice_color: text(roll.dice_color) || null,
  };
}

export function useCampaignDiceRolls(
  campaignId: number | null,
  handler: (roll: DiceRolled) => void
) {
  useChannel<unknown>(
    campaignId ? `private-campaign-${campaignId}-events` : null,
    "dice.rolled",
    (data) => {
      const roll = diceRolledOf(data);
      if (roll) handler(roll);
    }
  );
}

export function useTradeEvents(
  tradeRequestId: string | null,
  handler: (message: TradeEventMessage) => void
) {
  useChannel<unknown>(
    tradeRequestId ? `private-trade-${tradeRequestId}` : null,
    "trade.event",
    (data) => {
      if (hasType(data)) handler(data);
    }
  );
}

export function useBattleEvents(
  battleId: number | null,
  handler: (message: BattleEventMessage) => void
) {
  useChannel<unknown>(battleId ? `private-battle-${battleId}` : null, "battle.event", (data) => {
    if (hasType(data)) handler(data);
  });
}
