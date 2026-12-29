import type { BattleParticipant, BattleSummary } from "@/features/battles/types/battle-types";
import type { CampaignCapability } from "../capabilities";

export type CampaignRole = "owner" | "admin" | "player";
export type CampaignHeroDeathRoll = "d66" | "d100";

export type CampaignSummary = {
  id: number;
  name: string;
  join_code: string;
  max_players: number;
  max_heroes: number;
  max_hired_swords: number;
  max_games: number;
  starting_gold: number;
  hero_death_roll?: CampaignHeroDeathRoll;
  hero_level_thresholds?: number[];
  henchmen_level_thresholds?: number[];
  hired_sword_level_thresholds?: number[];
  enable_encampments?: boolean;
  enable_locations?: boolean;
  /** The campaign map: its districts, the roads between them and who holds each. */
  enable_map?: boolean;
  /** The name of every warband's default resource ("Wyrdstone" unless renamed). */
  default_resource_name?: string;
  /**
   * What selling the default resource fetches in all: a row for 1 to 7 shards and then 8 or
   * more, each with a price for each warband size band (1-3 warriors up to 16+). The book's
   * until Settings changes it.
   */
  wyrdstone_prices?: number[][];
  /** Plots and CP: each warband follows a plot and holds a campaign point total. */
  enable_campaign_points?: boolean;
  /**
   * Blood pacts (Mutiny in Marienburg's rule, generic): while on, a hired sword's card carries the
   * blood pact tick and the post-game rolls 2D6 for each hired sword who could still swear one.
   */
  enable_blood_pacts?: boolean;
  /** The rulebook's underdog bonus, suggested in the post battle (on unless turned off). */
  underdog_experience?: boolean;
  /** Units earn accolades (on unless turned off; apps/accolades). */
  accolades?: boolean;
  /** The exploration chart the post-game explores by; null is the book's Mordheim chart. */
  exploration_chart_id?: number | null;
  /** The settings in play (grading phase 1): the ones ticked, the always-on Mordheim among them. */
  setting_ids?: number[];
  /** The published campaign it plays, which dictates its rules; null for one that picked none. */
  preset_id?: number | null;
  player_count: number;
  role: CampaignRole;
  /** The caller's permission codes; only the campaign detail endpoint includes them. */
  permissions?: string[];
  /**
   * What the caller may do (design 0.29); only the detail includes them. Read them through
   * `capabilities.ts`, which treats a missing flag as false.
   */
  capabilities?: Partial<Record<CampaignCapability, boolean>>;
  in_progress: boolean;
  /** Set while the campaign is archived: read-only for everyone until its owner restores it. */
  archived_at?: string | null;
  /** Chat messages from others after your read mark (the detail only, CAMP-TWEAK-09). */
  chat_unread?: number;
  /** The most games any warband has played, 1 before any: "Battle turn 3" (the detail only). */
  battle_turn?: number;
  /**
   * A workshop (apps/workshop) is a player's hidden campaign holding his custom warbands, lists
   * and content, shown at `/workshop/<id>`, never as a campaign; a campaign's kind is "campaign".
   */
  kind?: "campaign" | "workshop";
  /** Your own warband in it, or null without one (the campaigns list only). */
  my_warband?: { id: number; name: string; type_name: string } | null;
  created_at: string;
  updated_at: string;
};

export type CampaignCreatePayload = {
  name: string;
  /** The settings in play; without them, the preset's (Up to 1c when neither is sent). */
  setting_ids?: number[];
  /** The content grade preset ("1c"), not the campaign preset below. */
  preset?: string;
  /** The published campaign it plays: what it dictates is applied, what is sent here winning. */
  preset_id?: number | null;
  max_players?: number;
  max_heroes?: number;
  max_hired_swords?: number;
  max_games?: number;
  starting_gold?: number;
  hero_death_roll?: CampaignHeroDeathRoll;
  enable_encampments?: boolean;
  enable_locations?: boolean;
  enable_map?: boolean;
  enable_campaign_points?: boolean;
  enable_blood_pacts?: boolean;
  /** Blank: the preset's main resource, else Wyrdstone. */
  default_resource_name?: string;
};

export type CampaignUpdatePayload = {
  in_progress?: boolean;
  /** A rename (the owner): trimmed, never blank. */
  name?: string;
  max_heroes?: number;
  max_hired_swords?: number;
  starting_gold?: number;
  /** With a new starting gold: whether existing warbands get the difference (decision 6). */
  adjust_existing_warbands?: boolean;
  hero_death_roll?: CampaignHeroDeathRoll;
  enable_encampments?: boolean;
  enable_locations?: boolean;
  enable_map?: boolean;
  hero_level_thresholds?: number[];
  henchmen_level_thresholds?: number[];
  hired_sword_level_thresholds?: number[];
  /** Replaces the settings in play (Mordheim stays). */
  setting_ids?: number[];
  /**
   * The published campaign it plays. Changeable at any time: what it dictates is re-applied, the
   * settings it names are ticked on top of the campaign's own, and its rules are offered, not
   * copied (`POST campaigns/<id>/preset/rules/`). Null picks none.
   */
  preset_id?: number | null;
  /** Renames every warband's default resource. */
  default_resource_name?: string;
  /** The whole table: eight rows of six prices. */
  wyrdstone_prices?: number[][];
  enable_campaign_points?: boolean;
  enable_blood_pacts?: boolean;
  underdog_experience?: boolean;
  accolades?: boolean;
  /** The exploration chart the post-game explores by; null is the book's Mordheim chart. */
  exploration_chart_id?: number | null;
};

/** A PATCH's answer: the campaign, and what went ahead with a warning (a rename that merged). */
export type CampaignUpdateAnswer = CampaignSummary & {
  warnings?: { code: string; message: string }[];
};

export type CampaignJoinPayload = {
  join_code: string;
};

export type CampaignPlayer = {
  id: number;
  name: string;
  battle_busy?: boolean;
  battle_busy_status?: "inviting" | "prebattle" | "active" | "postbattle" | null;
  /** The open battle a busy player is in, and its last write (decision 1). */
  battle_busy_battle_id?: number | null;
  battle_busy_last_activity_at?: string | null;
  /** His own status in that battle(finished_battle is his post-game). */
  battle_busy_participant_status?: string | null;
  /** That battle's number ("In battle 6"). */
  battle_busy_battle_number?: number | null;
  /** He is fighting that battle: he can't be put in another until his fight is over. */
  battle_fighting?: boolean;
  warband?: {
    id: number;
    name: string;
    /** Its warband type's name. */
    type_name: string;
    wins: number | null;
    losses: number | null;
    rating?: number | null;
    /** Its campaign point total; the standings show it while the campaign has them on (apps/plots). */
    campaign_points?: number | null;
    /** Its heraldry, the standings' small banner (blank `banner`: none raised). */
    banner?: string;
    sigil?: string;
    sigil_color?: string;
    dice_color?: string | null;
  } | null;
};

export type CampaignBattleHistoryParticipant = {
  warband_id: number;
  warband_name: string;
  ooas: number | null;
  deaths: string[];
  xp_gain: number | null;
  exploration: number[];
};

/**
 * A battle's pivotal moment (next step 9), in fight order: the fight's by round, then the
 * results. A kill moment carries its kill's round; `unit` is the warband page's card it is about.
 */
export type CampaignBattleMoment = {
  id: number;
  /** "first_blood", "hero_slayer", "wiped_out"… */
  kind: string;
  /** "First Blood". */
  headline: string;
  /** "Kurt drew first blood against Magister Halvard." */
  detail: string;
  round: number | null;
  /** "Turn 2", "During" (a kill logged after the fight) or "Result". */
  tag: string;
  warband_id: number;
  warband_name: string;
  unit: { kind: "hero" | "henchmen_group" | "hireling"; id: number; name: string } | null;
};

export type CampaignBattleHistoryEntry = {
  id: number;
  /** The campaign battle number ("Battle 6"); null for a battle before numbers. */
  number?: number | null;
  scenario: string;
  winners: string[];
  date: string;
  participants: CampaignBattleHistoryParticipant[];
  moments?: CampaignBattleMoment[];
};

/**
 * One unit put out of action in a round of a battle's fight (William, 7 Nov 2026: "battles: just
 * do put out of action"): a warband's unit or a neutral creature (`warband_id` null), and who took
 * him out where a kill was recorded with it.
 */
export type BattleRecordOut = {
  name: string;
  warband_id: number | null;
  warband_name: string;
  by: string | null;
};

/** What the Aftermath recorded for one of a warband's units: its serious injuries and death. */
export type BattleRecordUnit = {
  name: string;
  unit_kind: "hero" | "henchman" | "hireling";
  group_name: string;
  /** Each serious injury's result in the order rolled ("Nervous Condition", "Survives"). */
  results: string[];
  dead: boolean;
};

/** GET battle-history/<battle>/record/: the battle round by round, then each warband's aftermath. */
export type BattleRecord = {
  rounds: { round: number; out_of_action: BattleRecordOut[] }[];
  aftermath: { warband_id: number; warband_name: string; units: BattleRecordUnit[] }[];
};

export type CampaignChronicleKind =
  | "death"
  | "level"
  | "buy"
  | "trade"
  | "bounty_posted"
  | "bounty_claimed"
  | "accolade";

/** A chronicle filter: one kind, or a bounty's two ("bounty": posted and claimed). */
export type CampaignChronicleFilter = "death" | "level" | "buy" | "trade" | "bounty" | "accolade";

/** One chronicle entry (GET chronicle/): what happened, where, and when. */
export type CampaignChronicleEntry = {
  kind: CampaignChronicleKind;
  text: string;
  meta: string;
  at: string;
};

export type CampaignActiveBattle = {
  battle: BattleSummary;
  participants: BattleParticipant[];
  /** The owner tools that apply to this battle now (BATL-NEW-03). */
  actions?: { end: boolean; confirm_results: boolean; close_postbattle: boolean; cancel: boolean };
  /** Seconds since the battle's last write, and whether that is past the server's 24 h. */
  idle_seconds?: number | null;
  stuck?: boolean;
};

/** Who removed a post: an owner or admin, or its author (decision 8). */
export type PostRemovedBy = "admin" | "author";

export type CampaignMember = {
  id: number;
  name: string;
  email: string;
  role: CampaignRole;
  permissions: string[];
  warband_id?: number | null;
  warband_name?: string | null;
  /** Whether the reader may remove this member: the server's rule (`check_may_remove`). */
  can_remove?: boolean;
};

/**
 * What removing a member closes (`GET members/:user/removal/`). The warband is always kept and
 * comes back if they rejoin; `outcome` is `cancelled` (for everyone) or `skipped` (only them, the
 * battle goes on). Trades that have already run out aren't listed.
 */
export type MemberRemovalPreview = {
  member: { id: number; name: string; role: CampaignRole };
  warband: { id: number; name: string } | null;
  battles: { id: number; scenario: string; status: string; outcome: "cancelled" | "skipped" }[];
  trades: { id: string; status: string; with: { id: number; name: string } }[];
  notifications: number;
};

/** What leaving closes (`GET leave/`): removal's preview, and whether it archives the campaign. */
export type LeavePreview = MemberRemovalPreview & { archives_campaign: boolean };

/** A permission code as `GET permissions/` (and the grant PUT) answer it, in the server's order. */
export type CampaignPermission = {
  code: string;
  label: string;
  description: string;
};

export type CampaignMessage = {
  id: number;
  campaign_id: number;
  user_id: number | null;
  username: string;
  /** Empty once removed. */
  body: string;
  created_at: string;
  removed_at?: string | null;
  removed_by?: PostRemovedBy | null;
};

/** A setting (grading phase 1): the world or supplement content belongs to, holding its grade. */
export type Setting = {
  id: number;
  slug: string;
  name: string;
  /** 1a, 1b, 1c, 2a, 2b or 3. */
  grade: string;
  /** The grade's name: Official, Unofficial, Experimental, Reliable, Supplemental, Draft. */
  grade_label: string;
  sort_order: number;
  /** In play in every campaign: Mordheim. */
  always_on: boolean;
  /** How many of the book's warband types it holds. */
  warband_types: number;
};

/** "Up to 1c": every setting at or below the grade, which the owner then adjusts. */
export type SettingPreset = {
  grade: string;
  label: string;
  description: string;
  setting_ids: number[];
};

export type SettingsList = { settings: Setting[]; presets: SettingPreset[] };

/** One thing a preset dictates: the campaign settings field, its label and its value in words. */
export type CampaignPresetSet = {
  field: string;
  label: string;
  value: boolean | number | string;
  /** "on", "6", "D66", "Wasteland Exploration". */
  text: string;
  /** The warning to show once the value is departed from, worded by the server. */
  departure: string;
};

/** A published campaign on the creation and settings dropdown (`GET campaign-presets/`). */
export type CampaignPreset = {
  id: number;
  slug: string;
  name: string;
  sort_order: number;
  /** The settings it guides the content choice towards; they are ticked, never unticked for it. */
  setting_ids: number[];
  setting_names: string[];
  /** What it dictates, in the pages' order; empty for a preset that dictates nothing (Mordheim). */
  sets: CampaignPresetSet[];
  /** How many rules it carries. */
  rule_count: number;
  /** How many standalone charts it holds: a table belonging to a rule or a result rides with its owner. */
  chart_count: number;
  location_count: number;
  encampment_count: number;
};

/**
 * What a campaign's preset means for it (`GET campaigns/<id>/preset/`): what it dictates, where
 * the campaign departs from it (a warning beside a greyed, still operable control) and which of
 * its rules the campaign lacks.
 */
export type CampaignPresetState = {
  preset_id: number | null;
  preset_name: string;
  sets: CampaignPresetSet[];
  departures: { field: string; label: string; message: string }[];
  /** The titles it would add; the campaign keeps the rules it already holds by title. */
  rule_count: number;
  chart_count: number;
};
