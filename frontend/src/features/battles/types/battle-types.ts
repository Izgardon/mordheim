import type { BattleWarning } from "@/features/battles/utils/battle-warnings";
import type { CampaignHeroDeathRoll } from "@/features/campaigns/types/campaign-types";
import type { Fee } from "@/features/hirelings/fees";

export type BattleFlowType = "normal" | "reported_result";
export type BattleStateView = "full" | "prebattle" | "active" | "postbattle";

export type BattleStatus =
  | "inviting"
  | "reported_result_pending"
  | "prebattle"
  | "active"
  | "postbattle"
  | "ended"
  | "canceled";

export type BattleParticipantStatus =
  | "invited"
  | "accepted"
  | "reported_result_pending"
  | "reported_result_approved"
  | "reported_result_declined"
  | "joined_prebattle"
  | "ready"
  | "canceled_prebattle"
  | "declined"
  | "in_battle"
  | "finished_battle"
  | "confirmed_postbattle";

export type BattleUnitStats = {
  movement: number;
  weapon_skill: number;
  ballistic_skill: number;
  strength: number;
  toughness: number;
  wounds: number;
  initiative: number;
  attacks: number;
  leadership: number;
  armour_save: number | null;
};

export type BattleCustomUnit = {
  key: string;
  name: string;
  unit_type: string;
  rating?: number;
  stats: BattleUnitStats;
};

/** A unit's state in the fight besides out of action (which has its own event). */
export type BattleUnitStatus = "knocked_down" | "stunned";

/** A neutral creature's state: the four the status button cycles through. */
export type BattleCreatureStatus = "standing" | "knocked_down" | "stunned" | "out_of_action";

/**
 * One creature nobody plays; `key` is stable, so a kill can name it. It carries its own type and
 * profile (the bestiary's, or none when typed in), so a group may hold several kinds.
 */
export type BattleNeutralCreature = {
  key: string;
  name: string;
  creature_type: string;
  stats: Partial<BattleUnitStats>;
  max_wounds: number;
  status: BattleCreatureStatus;
  wounds: number;
};

/** A group of creatures nobody plays: a name, and whatever creatures were added to it. */
export type BattleNeutralGroup = {
  key: string;
  name: string;
  creatures: BattleNeutralCreature[];
};

/** Someone asked for the next round: the round, who asked, and who has agreed (user ids). */
export type BattleRoundRequest = { round: number; asked_by: number; agreed: number[] };

export type BattleUnitInformationEntry = {
  stats_override: Partial<BattleUnitStats>;
  notes?: string;
  current_wounds?: number | null;
  out_of_action: boolean;
  /** The unit's live kills, which the server counts from its kill table (never stored or sent). */
  kill_count: number;
  /** Knocked down or stunned; left out while the unit stands. */
  status?: BattleUnitStatus;
  /** A rider off his mount for the rest of the battle; left out otherwise. */
  dismounted?: boolean;
};

export type BattlePostbattleSeriousInjuryRoll = {
  roll_type: "d6" | "d66" | "d100";
  rolls: number[];
  result_code: string;
  result_label: string;
  dead_suggestion: boolean;
  /** Ticked to apply at finalise (default true); only the unit's last roll counts (BUG-47). */
  apply?: boolean;
  /** What the server's table says the result does. */
  effect?: {
    /**
     * "mutation": the D100's 100, followed by a D66 on the random mutation table; "madness": a
     * follow-up D6 naming the special he gains; "xp": Experience gained; "robbed": every item he
     * carries is lost (William, 1 Dec 2026).
     */
    kind:
      | "dead"
      | "stat"
      | "special"
      | "none"
      | "manual"
      | "mutation"
      | "madness"
      | "xp"
      | "robbed";
    stat?: string;
    change?: number;
    special?: string;
    /**
     * A result that keeps the unit out of games (Deep Wound, Captured...): how many, and the dice
     * the book rolls for them. Postbattle offers it as the unit's missing games.
     */
    misses?: { games: number; dice?: string };
    /** Survives Against the Odds' Experience. */
    xp?: number;
    /** Madness's follow-up: its dice and the special each span gives, the server's split. */
    follow_up?: { dice: "D6"; results: { low: number; high: number; special: string }[] };
  };
  /** A Mutation's follow-up D66 on the random mutation table: its special is gained at finalise. */
  mutation?: BattlePostbattleMutationRoll;
  /** Madness's follow-up D6 and the special it gives. */
  madness?: {
    rolls: number[];
    result_code?: string;
    name?: string | null;
    special?: string | null;
  };
};

/**
 * A Mutation's follow-up roll: its two D6 (tens, units), and what the server's table says of them
 * (the result's name, and the special it gives and its type).
 */
export type BattlePostbattleMutationRoll = {
  rolls: number[];
  result_code?: string;
  name?: string;
  special?: string;
  special_type?: string;
};

/** The missing games a hero's or hired sword's injury sets at finalise: the player's opt-in. */
export type BattlePostbattleMissingGames = { games: number; reason: string };

export type BattlePostbattleUnitResult = {
  unit_name: string;
  unit_kind: "hero" | "hireling" | "henchman";
  unit_type: string;
  group_name: string;
  out_of_action: boolean;
  kill_count: number;
  xp_earned: number;
  dead: boolean;
  special_ids: number[];
  serious_injury_rolls: BattlePostbattleSeriousInjuryRoll[];
  /** Battle stat changes become permanent only when ticked (SEC-10, decision 6). */
  keep_stats?: boolean;
  /** Ticked from the last roll's `misses`: set at finalise (heroes and hired swords only). */
  missing_games?: BattlePostbattleMissingGames;
  /** The advances rolled in the Aftermath, taken at finalise (a group's ride on each member). */
  advances?: BattlePostbattleAdvance[];
};

/**
 * An advance rolled in the Aftermath: the advance id (a stat, Skill, Spell, Special, LGT for the
 * lad's got talent, resolved from the card, or Pending while a hero's follow-up D6 is still to be
 * rolled or typed), the threshold it was for and the dice (2D6, then the D6 that followed).
 */
export type BattlePostbattleAdvance = {
  id: string;
  label: string;
  at: number;
  rolls: number[];
  /** The lad's got talent's picks, promoted at the Experience step's Next (William, 29 Nov 2026). */
  promote?: { henchman_id: number; skill_lists: string[]; dismiss_hero_id: number | null };
};

export type BattlePostbattleExploration = {
  dice_values: number[];
  resource_id: number | null;
  amount_override?: number | null;
  /** Server-computed (the chart, or the override) and server-kept; ignored on input. */
  amount?: number;
  previous_rolls?: number[][];
};

/** An upkeep resource line: paid from the counter named (null: not paid), else from the one of its name. */
export type UpkeepResourceLine = { resource: string; amount: number; resource_id?: number | null };

export type BattlePostbattleUpkeepEntry = {
  unit_name: string;
  /** The gold paid (null: none, a fee in his rules). */
  cost: number | null;
  /** The resources paid (the fees step), from the warband's counters at Ready. */
  resources?: UpkeepResourceLine[];
  /** The suggestion's note ("15 gc*"): a reminder, never saved. */
  note?: string;
  /** Paid at camp (a tick: upkeep is charged at Ready either way, unless he was let go). */
  paid?: boolean;
};

export type BattlePostbattleUpkeep = {
  pay_upkeep: boolean;
  entries: Record<string, BattlePostbattleUpkeepEntry>;
};

export type BattlePostbattleFindItem = {
  item_id: number;
  name: string;
  type: string | null;
  cost: number | null;
};

export type BattlePostbattleFinds = {
  gold_crowns: number;
  items: BattlePostbattleFindItem[];
};

/** The aftermath's three steps, in the order the page walks them. */
export type AftermathStep = "injuries" | "xp" | "explore";

/**
 * What the aftermath has already handed over to the warband (the server's own record, never sent):
 * the steps applied as the player pressed Next, when his aftermath was finished, and what the
 * explore step gave him.
 */
export type BattlePostbattleApplied = {
  applied: AftermathStep[];
  done_at: string | null;
  received: { shards?: number; resource?: string | null; gold?: number; items?: number };
};

export type BattlePostbattleState = {
  exploration: BattlePostbattleExploration;
  finds: BattlePostbattleFinds;
  upkeep: BattlePostbattleUpkeep;
  unit_results: Record<string, BattlePostbattleUnitResult>;
  /**
   * Each at-risk rider's D6 for his mount and whether it died: the player's roll and
   * result, never automatic; a dead mount leaves him at finalise. Left out when there is none.
   */
  mount_survival?: Record<string, BattlePostbattleMountSurvival>;
  /** The camp's record: the veterans' XP pool, what was sold and recruited. */
  camp?: BattlePostgameCamp;
  /** Server-kept: the steps already applied to the warband. Ignored on input. */
  aftermath?: BattlePostbattleApplied;
};

export type BattlePostgameCamp = {
  /** The 2D6 rolled for the veterans' XP pool and the XP shared out of it so far. */
  veterans?: { dice: number[]; spent: number };
  sold?: { name: string; quantity: number; gold: number }[];
  recruited?: { group: string; count: number; xp: number }[];
};

export type BattlePostbattleMountSurvival = { roll: number | null; dead: boolean };

/** A rider taken out of action on his mount: what its D6 must beat. */
export type BattleMountAtRisk = {
  unit_name: string;
  mount: string;
  /** It dies on this or less: 2, or 1 with Barding or a Farrier. */
  dies_on: number;
  saved_by?: ("barding" | "farrier")[];
};

export type BattleEventType =
  | "battle_created"
  | "participant_invited"
  | "participant_accepted"
  | "participant_joined_prebattle"
  | "participant_ready_set"
  | "participant_ready_unset"
  | "participant_canceled_prebattle"
  | "participant_rejoined"
  | "battle_prebattle_opened"
  | "battle_started"
  | "participant_joined_battle"
  | "item_used"
  | "unit_ooa_set"
  | "unit_ooa_unset"
  | "unit_kill_recorded"
  | "participant_finished_battle"
  | "battle_entered_postbattle"
  | "winner_declared"
  | "participant_confirmed_postbattle"
  | "battle_ended"
  | "battle_canceled"
  | "participant_declined"
  | "unit_kill_voided"
  | "item_used_voided"
  | "battle_results_confirmed"
  | "battle_record_edited"
  | "round_requested"
  | "round_agreed"
  | "round_request_withdrawn"
  | "round_started"
  | "neutral_group_added"
  | "neutral_creature_added"
  | "neutral_ooa_set"
  | "chart_rolled";

export type BattleSummary = {
  id: number;
  campaign_id: number;
  created_by_user_id: number;
  flow_type: BattleFlowType;
  status: BattleStatus;
  scenario: string;
  /** The campaign scenario it is played as (`GET scenarios/:id/`), null when the name was typed. */
  scenario_id: number | null;
  winner_warband_ids_json: number[];
  created_at: string;
  updated_at: string;
  started_at: string | null;
  ended_at: string | null;
  post_processed_at: string | null;
  channel: string;
  /** Raised by every write others see (PERF-34; adopted in PR B). */
  state_version?: number;
  /** The last battle write (decision 2: "idle N days"). */
  last_activity_at?: string;
  /** When unanswered invites or an unfinished postbattle close; null otherwise. */
  closes_at?: string | null;
  /** Past `closes_at`, waiting to be settled by the next list read or write. */
  overdue?: boolean;
  /** Every player has finished his fight; the results wait for the last one (decision 4). */
  results_pending?: boolean;
  results_confirmer_user_id?: number | null;
  /** The fight's round, from 1. */
  round?: number;
  /** The open ask for the next round: who asked and who has agreed. */
  round_request?: BattleRoundRequest | null;
  /** Creatures nobody plays, in every snapshot (never rostered). */
  neutral_groups?: BattleNeutralGroup[];
  /** The campaign battle number ("Battle 6"): the most games any of its warbands has played, this one
   * included; fixed once the battle starts. */
  number?: number | null;
};

/** The fields every participant view has; `?view=active` sends only these (IMP-54). */
export type BattleParticipantCore = {
  id: number;
  battle_id: number;
  status: BattleParticipantStatus;
  connection_state: "online" | "offline";
  last_event_id: number;
  last_seen_at: string | null;
  selected_unit_keys_json: string[];
  /** What he said when he finished his fight (decision 4); null until then. */
  declared_result?: "won" | "lost" | "undecided" | null;
  /** His last write or read (BATL-NEW-08: "idle N days"). */
  last_activity_at?: string | null;
  unit_information_json: Record<string, BattleUnitInformationEntry>;
  custom_units_json: BattleCustomUnit[];
  user: {
    id: number;
    label: string;
  };
  warband: {
    id: number;
    name: string;
  };
};

/** When the participant was invited, answered, joined, readied and finished; not in `active`. */
export type BattleParticipantTimeline = {
  invited_by_user_id: number | null;
  invited_at: string | null;
  responded_at: string | null;
  joined_at: string | null;
  ready_at: string | null;
  canceled_at: string | null;
  battle_joined_at: string | null;
  finished_at: string | null;
  confirmed_at: string | null;
  /** Postbattle closed or expired before this player finished it (BUG-09). */
  skipped_postbattle: boolean;
};

export type BattlePostbattleDraftJson = BattlePostbattleState | Record<string, never>;

/** `?view=active`: the core only. */
export type ActiveViewParticipant = BattleParticipantCore;

/** `?view=prebattle`: the timeline and the declared rating. */
export type PrebattleViewParticipant = BattleParticipantCore &
  BattleParticipantTimeline & { declared_rating: number | null };

/** `?view=postbattle`: the timeline and the postbattle draft. */
export type PostbattleViewParticipant = BattleParticipantCore &
  BattleParticipantTimeline & { postbattle_json: BattlePostbattleDraftJson };

/** `?view=full`: what every write answers with and every socket snapshot carries. */
export type FullViewParticipant = PrebattleViewParticipant & PostbattleViewParticipant;

/** The participant shape each `state/` view returns. */
export type BattleParticipantForView = {
  full: FullViewParticipant;
  prebattle: PrebattleViewParticipant;
  active: ActiveViewParticipant;
  postbattle: PostbattleViewParticipant;
};

/**
 * A participant as the battle pages cache it: reads ask for the shown page's view while writes
 * and socket snapshots carry the full one, so anything beyond the core may be missing.
 */
export type BattleParticipant = BattleParticipantCore &
  Partial<BattleParticipantTimeline> & {
    declared_rating?: number | null;
    postbattle_json?: BattlePostbattleDraftJson;
  };

/** What a kill event says (`unit-kill/`): who took whom out, and whether it earns XP. */
export type UnitKillPayload = {
  killer?: { unit_key?: string; warband_id?: number; name?: string };
  /** A unit of another warband (its key and warband), or only the name typed for one. */
  victim?: {
    unit_key?: string | null;
    warband_id?: number | null;
    name?: string | null;
    type_name?: string | null;
    /** A neutral creature's key. */
    neutral_key?: string;
  };
  /** The round it happened in, for a kill in the fight. */
  round?: number;
  /** The kill took its victim out of action; undoing it puts him back. */
  victim_ooa?: boolean;
  earned_xp?: boolean;
  source?: "battle" | "postbattle";
  /** How it was done, as the kill sheet asked. */
  how?: "melee" | "shooting" | "magic" | "other";
  /** The battle accolades the take-down earned as the fight stood, by code (the server's). */
  accolades?: string[];
  [field: string]: unknown;
};

/** What an item use says: the unit and the single-use item (BUG-72's whitelisted fields). */
export type ItemUsedPayload = {
  participant_user_id?: number;
  unit_key?: string;
  unit_id?: number | null;
  unit_type?: string;
  item_id?: number;
  item_name?: string;
  [field: string]: unknown;
};

/** What an undo says: the event it voided (BUG-11). */
export type VoidPayload = {
  voided_event_id?: number;
  unit_key?: string;
  [field: string]: unknown;
};

/**
 * A campaign chart rolled in battle (random happenings, William, 2 Dec 2026): the chart, its
 * dice, the total and the result the server found for it (null when no result holds it). The
 * result's text is read from the campaign's charts, so the broadcast stays small.
 */
export type ChartRolledPayload = {
  chart_id: number;
  title: string;
  when: "game_start" | "each_turn";
  dice: string;
  faces: number[];
  total: number;
  round: number;
  row: { id: number; result: string; name: string } | null;
  [field: string]: unknown;
};

type BattleEventBase = {
  id: number;
  battle_id: number;
  actor_user_id: number | null;
  created_at: string;
  /** Set when a kill or item use was undone; the event stays in the timeline (BUG-11). */
  voided_at?: string | null;
};

type TypedEventType =
  | "unit_kill_recorded"
  | "item_used"
  | "unit_kill_voided"
  | "item_used_voided"
  | "chart_rolled";

/** A timeline event, typed by `type` for the events the pages read (IMP-54). */
export type BattleEvent =
  | (BattleEventBase & { type: "unit_kill_recorded"; payload_json: UnitKillPayload })
  | (BattleEventBase & { type: "item_used"; payload_json: ItemUsedPayload })
  | (BattleEventBase & { type: "unit_kill_voided" | "item_used_voided"; payload_json: VoidPayload })
  | (BattleEventBase & { type: "chart_rolled"; payload_json: ChartRolledPayload })
  | (BattleEventBase & {
      type: Exclude<BattleEventType, TypedEventType>;
      payload_json: Record<string, unknown>;
    });

/** A battle with its participants in one view's shape. */
export type BattleInjuryEffect = NonNullable<BattlePostbattleSeriousInjuryRoll["effect"]>;

/** One row of a serious-injury table: the rolls from `low` to `high` (D66 codes for d66). */
export type BattleInjuryTableRow = {
  low: number;
  high: number;
  label: string;
  effect: BattleInjuryEffect;
  /** The book's line for the result (the D66's; the D6's and the D100's are blank). */
  text?: string;
};

/** The postbattle rules the server applies (IMP-52), in `state/?view=postbattle`. */
export type BattlePostbattleRules = {
  /** Ascending; the first row whose `max_total` (null: no limit) covers the dice total. */
  exploration_table: { max_total: number | null; amount: number }[];
  exploration_dice: { max: number; max_chosen: number };
  /** Which chart the campaign explores by; its places are read from `campaigns/:id/exploration/`. */
  exploration_chart?: { id: number | null; name: string };
  /** What the dice total gives on a chart that pays no shards (its `exploration_table` is empty). */
  exploration_income_note?: string;
  /** Heroes' (and hero-table hirelings') serious-injury table; the rest roll d6. */
  hero_death_roll: CampaignHeroDeathRoll;
  /** Only the tables its units roll on: the d6 and the campaign's hero table. */
  injury_tables: Partial<Record<"d6" | "d66" | "d100", BattleInjuryTableRow[]>>;
  /**
   * The random mutation table the D100's Mutation rolls on (a D100 campaign's only; a broadcast's
   * rules come without it, and the page keeps the one it had).
   */
  random_mutations?: BattleRandomMutation[];
};

/**
 * A D66 result of the random mutation table: its name as the table prints it, the special it gives
 * (its name and type) and the special's text.
 */
export type BattleRandomMutation = {
  roll: number;
  name: string;
  special: string;
  special_type: string;
  text: string;
};

/** The server's suggestions for the reader's own postbattle (IMP-52). */
export type BattlePostbattleSuggestion = {
  /**
   * Per unit: the suggested XP, why (BATL-NEW-09: "survived" +1, "2 kills" +2, "winning
   * leader" +1...) and the level-ups that XP would bring (BATL-NEW-10).
   */
  unit_results: Record<
    string,
    { xp_earned: number; reasons?: { label: string; xp: number }[]; level_ups?: number }
  >;
  exploration: { dice_count: number };
  /** Every hireling but one who stays for one battle; a formula is a reminder beside the cost. */
  upkeep: {
    entries: Record<
      string,
      { unit_name: string; cost: number | null; resources?: UpkeepResourceLine[]; note?: string }
    >;
  };
  /**
   * Who is suggested to leave now (only when someone is): each selected hireling who stays for
   * one battle. Never automatic; dismissing is `DELETE warbands/<id>/hirelings/<id>/`.
   */
  dismiss?: { entries: Record<string, { unit_name: string; reason: string }> };
  /** Each selected rider taken out of action on his mount (only when there is one, step 5). */
  mount_survival?: { entries: Record<string, BattleMountAtRisk> };
};

/**
 * What the reader may do with the battle now, by the server's own rules (`GET state/` only):
 * start (prebattle, everyone ready), end (active), cancel (before postbattle), close postbattle,
 * start the next round anyway.
 */
export type BattleCapabilities = {
  start: boolean;
  cancel: boolean;
  close_postbattle: boolean;
  /** Finish your own fight (decision 4). */
  finish_mine?: boolean;
  /** Confirm the results: the last player to finish, or a battle manager, in postbattle. */
  confirm_results?: boolean;
  /** Start the next round anyway: the creator or a battle manager, still fighting (William). */
  force_round?: boolean;
  /** The creator's End battle, before decision 4 (an older server). */
  end?: boolean;
};

/** What a broadcast says each reader may do: every player's flags and a battle manager's. */
export type BroadcastCapabilities = {
  by_user: Record<string, BattleCapabilities>;
  manager: BattleCapabilities;
};

export type BattleStateOf<Participant extends BattleParticipantCore> = {
  battle: BattleSummary;
  participants: Participant[];
  events: BattleEvent[];
  /** Only in the acting player's answer, only when there are any. */
  warnings?: BattleWarning[];
  /** Only in `state/?view=postbattle`, for the reader's own participant. */
  suggested_postbattle?: BattlePostbattleSuggestion;
  rules?: BattlePostbattleRules;
  /** In `state/` reads and write answers: what the reader may do (the battle as it was read). */
  capabilities?: BattleCapabilities;
  /** Where the Confirm results modal starts: warband ids by declared side (decision 4). */
  confirm_results?: { winners: number[]; losers: number[]; undecided: number[] };
  /** The reader's place in the battle (BATL-NEW-01). */
  viewer?: BattleViewer;
  /**
   * Your own battle notes ("Only you see these"): in `state/` reads and your own write answers,
   * never on a participant and never in a broadcast, which one message sends to every player.
   */
  your_notes?: string;
};

/** Where the reader stands in a battle, and the page where he carries on (BATL-NEW-01). */
export type BattleViewer = {
  participant_status: BattleParticipantStatus | null;
  unfinished: boolean;
  page: "prebattle" | "active" | "postbattle" | null;
  /**
   * The open battles list only: for an invitation, your other pre-battles that accepting it
   * clears (one battle at a time): your own cancelled, the others left.
   */
  accepting_clears?: { battle_id: number; outcome: "cancel" | "withdraw" }[];
  /**
   * The open battles list only: your post-game of it is done and it is your last battle to start,
   * so the warband page keeps its After the battle section (William, 29 Nov 2026).
   */
  after_battle?: boolean;
};

/** The battle as the pages cache it. */
export type BattleState = BattleStateOf<BattleParticipant> & {
  /**
   * Client-side: the battle's and participants' statuses when `capabilities` were read
   * (`capabilityBasis`); once they differ, the capabilities are stale until the next read.
   */
  capabilitiesBasis?: string;
};

/**
 * An item's pre-battle roll: a shared rule's (its name) or the item's own rule's (null), its dice
 * ("D6") and what the roll does.
 */
/** An item rule's pre-battle roll, with the D6 tables it is rolled on. */
export type BattleRosterItemRoll = {
  rule: string | null;
  roll: string;
  text: string;
  tables?: { columns: string[]; rows: string[][] }[];
};

/**
 * A ranged weapon's shot (the server's `battles/services/ranged.py`): its strength as printed and
 * as read, a fixed number or the user's Strength plus a step ("As user +1"), or neither.
 */
export type BattleRosterRangedShot = {
  strength: string;
  fixed: number | null;
  userPlus: number | null;
};

export type BattleRosterItem = {
  id: number;
  name: string;
  count: number;
  singleUse: boolean;
  /** Its rules with a pre-battle roll, shared or its own (left out when none has one). */
  prebattleRolls?: BattleRosterItemRoll[];
  /** A Ranged or Blackpowder weapon's shot (left out for any other item). */
  ranged?: BattleRosterRangedShot;
};

export type BattleRosterSingleUseItem = {
  id: number;
  name: string;
  quantity: number;
};

export type BattleRosterDetailEntry = {
  id: number;
  name: string;
  /** A skill's or special's pre-battle roll ("D6") and what it does (left out when it has none). */
  prebattleRoll?: string;
  prebattleText?: string;
};

export type BattleRosterSpellEntry = BattleRosterDetailEntry & {
  dc?: string | number | null;
};

/**
 * A mount or pet on a battle roster (camelCase like the roster; the stats stay snake_case), with
 * its beast's skills, specials and spells (step 5; each left out when empty). A pet with a profile
 * fights as its own model under `key` (`pet:<owner kind>:<item row id>`).
 */
export type BattleRosterCompanion = {
  key?: string;
  itemId: number;
  name: string;
  hasProfile: boolean;
  stats: BattleUnitStats | null;
  skills?: BattleRosterDetailEntry[];
  specials?: BattleRosterDetailEntry[];
  spells?: BattleRosterSpellEntry[];
};

/** The rider's mount: its M (null without a profile) and what it adds to the rating. */
export type BattleRosterMount = BattleRosterCompanion & {
  movement: number | null;
  ratingBonus: number;
};

/**
 * A unit's companions as its roster entry carries them (the bestiary rewrite, step 4): a group's
 * members ride its mounts one each, and every member lists its pets. `effectiveStats`: a mounted
 * unit's M, for display only (null on foot); its ridden save is in `stats`, because mounting wrote
 * it. `footStats`: what the server says a rider shows once he dismounts in the battle, his save
 * without the mount's step (null for a rider left with none; the whole field is null without a
 * mount). The client picks one or the other and works out neither.
 */
export type BattleRosterCompanionFields = {
  mount?: BattleRosterMount | null;
  pets?: BattleRosterCompanion[];
  effectiveStats?: { movement: number | null } | null;
  footStats?: { armour_save: number | null } | null;
};

/**
 * How many more of its warband's battles a roster unit misses, and why (0 and "" while it
 * fights): prebattle leaves it out at first. A henchman carries his own (a group misses none).
 */
export type BattleRosterMissingFields = {
  missingGames?: number;
  missingReason?: string;
};

export type BattleRosterUnit = BattleRosterCompanionFields & {
  key: string;
  id: number;
  kind: "hero" | "hireling" | "henchman";
  displayName: string;
  unitType: string;
  /** How many more games it misses, and why (`BattleRosterMissingFields`). */
  missingGames?: number;
  missingReason?: string;
  /** A henchman: the loadout rows he lacks (he starts without each), and why he is left out at first. */
  gaps?: { rowId: number; itemId: number; name: string; reason: string }[];
  outReason?: string | null;
  stats: BattleUnitStats;
  items: BattleRosterItem[];
  singleUseItems: BattleRosterSingleUseItem[];
  skills: BattleRosterDetailEntry[];
  /** A hero's or hired sword's skill groups (his `available_skills`): a skill shows under the first. */
  skillAccess?: string[];
  spells: BattleRosterSpellEntry[];
  specials: BattleRosterDetailEntry[];
  /** His upkeep (structured fee). */
  upkeepFee?: Fee;
  noLevelUps?: boolean;
  /** Hirelings: what it is, the injury table it rolls on, how long it stays, what it is paid in. */
  hirelingKind?: "hired_sword" | "dramatis_persona";
  injuryTable?: "henchman" | "hero";
  stays?: "always" | "one_battle";
  paymentNote?: string;
};

export type BattleRosterGroup = {
  id: number;
  name: string;
  unitType: string;
  /** A group recruited from a creature: its beast (null otherwise). */
  sourceBeastId?: number | null;
  beastKind?: "mount" | "pet" | "creature" | null;
  /** The group's own pets (a keyed one fights as its own model, step 5). */
  pets?: BattleRosterCompanion[];
  /**
   * A mounted group's mount warnings (the warband page's): every member carries the same gear, so
   * a group short of mounts, or on more than one kind, is noted in prebattle. Never a block.
   */
  mountWarnings?: BattleWarning[];
  members: BattleRosterUnit[];
};

export type BattleParticipantRoster = {
  heroes: BattleRosterUnit[];
  hirelings: BattleRosterUnit[];
  henchmenGroups: BattleRosterGroup[];
};

export type BattleRosterMap = Record<string, BattleParticipantRoster>;

export type BattleCreatePayload = {
  scenario: string;
  /** The campaign scenario picked, when one was (the name is sent as well). */
  scenario_id?: number | null;
  participant_user_ids?: number[];
  participant_ratings?: Record<string, number | null>;
};

export type ReportBattleResultPayload = {
  scenario: string;
  scenario_id?: number | null;
  battle_date: string;
  participant_user_ids: number[];
  winner_warband_ids: number[];
};

/** A reported result still waiting for answers, as `pending-results/` lists it (BUG-46). */
export type PendingReportedResult = {
  battle_id: number;
  campaign_id: number;
  status: BattleStatus;
  scenario: string;
  battle_date: string | null;
  winner_warband_ids: number[];
  winner_warband_names: string[];
  created_by_user_id: number;
  created_by_user_label: string;
  created_at: string;
  participants: {
    user_id: number;
    user_label: string;
    warband_id: number;
    warband_name: string;
    status: BattleParticipantStatus;
  }[];
  awaiting_my_answer: boolean;
  can_withdraw: boolean;
};

export type BattleInviteNotification = {
  id: string;
  notificationDbId: number;
  battleId: number;
  campaignId: number;
  title: string;
  scenario: string;
  battleDate: string;
  createdByUserId: number | null;
  createdByLabel: string;
  createdAt: string;
};

export type BattleResultRequestNotification = {
  id: string;
  notificationDbId: number;
  battleId: number;
  campaignId: number;
  title: string;
  scenario: string;
  battleDate: string;
  winnerWarbandIds: number[];
  winnerWarbandNames: string[];
  createdByUserId: number | null;
  createdByLabel: string;
  createdAt: string;
};
