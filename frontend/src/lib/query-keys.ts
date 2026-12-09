/**
 * Query keys for TanStack Query.
 *
 * Everything that belongs to a campaign lives under ["campaign", campaignId, ...], so
 * `queryClient.invalidateQueries({ queryKey: queryKeys.campaign.all(id) })` refreshes the whole
 * campaign (pull-to-refresh relies on this). Add new campaign-scoped keys below `campaign`.
 */

export type CatalogueKind =
  | "items"
  | "item-rules"
  | "skills"
  | "skill-groups"
  | "spells"
  | "specials"
  | "races"
  | "bestiary"
  | "hired-swords"
  | "dramatis-personae";

export const queryKeys = {
  /** Every setting and the grade presets (book data, not campaign-scoped). */
  settings: () => ["settings"] as const,
  /** The social sign-in providers this deploy has set up (read by the sign-in card). */
  ssoProviders: () => ["sso-providers"] as const,
  /** The published campaigns a campaign may play (the campaign presets), book data like the settings. */
  campaignPresets: () => ["campaign-presets"] as const,
  /** The accolades a unit may earn, in the server's words (apps/accolades): the same for everyone. */
  accolades: () => ["accolades"] as const,
  /** The races and sides a who-can list may name (book data). */
  warbandGroups: () => ["warband-groups"] as const,
  /** Your campaigns, as the campaigns page lists them. */
  campaigns: () => ["campaigns"] as const,
  /** Your workshops: the custom warbands and warband lists on the Home page (apps/workshop). */
  workshop: () => ["workshop"] as const,
  /** What a share code holds, read before an import (anyone signed in). */
  sharedCode: (code: string) => ["shared-code", code] as const,
  /** A shared warband's or list's public page, by its code (read by anyone, signed in or not). */
  shared: (kind: "warband" | "list", code: string) => ["shared", kind, code] as const,
  /** The book's warband templates and the types each serves (a workshop warband's type picker). */
  bookWarbandTemplates: () => ["book-warband-templates"] as const,
  account: {
    /** What deleting your account would do (read each time the delete dialog opens). */
    deletionPreview: () => ["account", "deletion"] as const,
    /** Phone notifications: on for this server, its key and the player's kinds. */
    push: () => ["account", "push"] as const,
    /** This browser's own push subscription (read from the browser, not the server). */
    pushDevice: () => ["account", "push-device"] as const,
  },
  campaign: {
    /** Everything of every campaign: what shows a player's name, read again after a rename. */
    every: () => ["campaign"] as const,
    all: (campaignId: number) => ["campaign", campaignId] as const,
    detail: (campaignId: number) => ["campaign", campaignId, "detail"] as const,
    /** Every permission code with its label and description (the grant menu's options). */
    permissionCatalogue: (campaignId: number) => ["campaign", campaignId, "permissions"] as const,
    /** Every member with their warband, rating and battle-busy fields (the overview's roster). */
    players: (campaignId: number) => ["campaign", campaignId, "players"] as const,
    /** Who plays whom: suggested games for Start a battle (read when its view opens; never kept). */
    pairings: (campaignId: number) => ["campaign", campaignId, "pairings"] as const,
    battleHistory: (campaignId: number) => ["campaign", campaignId, "battle-history"] as const,
    /** One ended battle round by round and its aftermath (the Battles page's open row). */
    battleRecord: (campaignId: number, battleId: number) =>
      ["campaign", campaignId, "battle-history", battleId, "record"] as const,
    /** What Change result offers for an ended battle (Settings → Battles, the owner and admins). */
    resultChoices: (campaignId: number, battleId: number) =>
      ["campaign", campaignId, "battle-history", battleId, "result"] as const,
    chronicle: (campaignId: number, kind: string) =>
      ["campaign", campaignId, "chronicle", kind] as const,
    /** The open bounties, with your warband's gold (`bounty.changed` writes each one in). */
    bounties: (campaignId: number) => ["campaign", campaignId, "bounties"] as const,
    /** Every other warband's heroes, for Post a bounty (read when the dialog opens). */
    bountyTargets: (campaignId: number) => ["campaign", campaignId, "bounties", "targets"] as const,
    /** What you can put to a claim on one bounty (read when Claim opens). */
    bountyCandidates: (campaignId: number, bountyId: number) =>
      ["campaign", campaignId, "bounties", bountyId, "candidates"] as const,
    /** Members with emails, roles and grants (Settings, for owners and admins). */
    members: (campaignId: number) => ["campaign", campaignId, "members"] as const,
    /** Open battles a battle manager can act on (Settings → Active Battles, manage_battles). */
    activeBattles: (campaignId: number) => ["campaign", campaignId, "battles", "active"] as const,
    /** Its encampment rules, groups and encampments, and the warbands you may take one for. */
    encampments: (campaignId: number) => ["campaign", campaignId, "encampments"] as const,
    /** The campaign map: its picture, districts, roads and the warbands you may take one for. */
    map: (campaignId: number) => ["campaign", campaignId, "map"] as const,
    /** The map's uploaded picture (a Blob), by its hash: a new picture is a new key. */
    mapImage: (campaignId: number, hash: string) =>
      ["campaign", campaignId, "map-image", hash] as const,
    /** The campaign's location groups with their locations (the page, the warband's panel, Search everything). */
    locations: (campaignId: number) => ["campaign", campaignId, "locations"] as const,
    /** The resources its warbands hold, by name (a fee's resource picker; the server's list). */
    resources: (campaignId: number) => ["campaign", campaignId, "resources"] as const,
    houseRules: (campaignId: number) => ["campaign", campaignId, "rules"] as const,
    /** Its own rules, not house rules (the overview, the Campaign rules page, Search everything). */
    campaignRules: (campaignId: number) => ["campaign", campaignId, "campaign-rules"] as const,
    /** Its charts: the dice tables a player looks up (the Campaign rules page, the battle menu). */
    campaignCharts: (campaignId: number) => ["campaign", campaignId, "campaign-charts"] as const,
    /** The warband types it may pick: the book's and its own, each in play or not. */
    warbandTypes: (campaignId: number) => ["campaign", campaignId, "warband-types"] as const,
    /** Its warband templates and the types each serves (Reference → Warbands), or one whole. */
    warbandTemplates: (campaignId: number) =>
      ["campaign", campaignId, "warband-templates"] as const,
    warbandTemplate: (campaignId: number, templateId: number) =>
      ["campaign", campaignId, "warband-templates", templateId] as const,
    /** The templates with what each holds by name (Search everything); a template write marks it stale. */
    warbandTemplateContents: (campaignId: number) =>
      ["campaign", campaignId, "warband-templates", "contents"] as const,
    /** The server's list of common house rules (`rules/common/`), the same for every campaign. */
    commonRules: (campaignId: number) => ["campaign", campaignId, "common-rules"] as const,
    /** The campaign chat's history, newest page first (an infinite query). */
    chat: (campaignId: number) => ["campaign", campaignId, "chat"] as const,
    /** What leaving would close for you (read each time the leave dialog opens). */
    leavePreview: (campaignId: number) => ["campaign", campaignId, "leave"] as const,
    /** What removing one member would close (read each time the remove dialog opens). */
    memberRemoval: (campaignId: number, userId: number) =>
      ["campaign", campaignId, "members", userId, "removal"] as const,
    /** A kind's catalogue list. */
    catalogue: (campaignId: number, kind: CatalogueKind) =>
      ["campaign", campaignId, "catalogue", kind] as const,
    /** Settings → Archived: the archived and removed entries of every kind (read on each visit). */
    archivedCatalogue: (campaignId: number) =>
      ["campaign", campaignId, "catalogue-archived"] as const,
    /**
     * A kind's single entries with their links (hired swords', dramatis personae's details), or
     * one of them. Outside the lists' key, so a write to the lists doesn't read an entry it just
     * deleted or reverted; the writes cache their answer, and `catalogue.changed` marks them stale.
     */
    catalogueEntries: (campaignId: number, kind: CatalogueKind) =>
      ["campaign", campaignId, "catalogue-entry", kind] as const,
    catalogueEntry: (campaignId: number, kind: CatalogueKind, entryId: number) =>
      ["campaign", campaignId, "catalogue-entry", kind, entryId] as const,
    /**
     * What holds one entry (read as its delete confirm opens). Outside the catalogue key, so a
     * write to the kind's lists doesn't read it again.
     */
    catalogueUsage: (campaignId: number, kind: CatalogueKind, entryId: number) =>
      ["campaign", campaignId, "catalogue-usage", kind, entryId] as const,
    openBattles: (campaignId: number) => ["campaign", campaignId, "battles", "open"] as const,
    /** Your reported results still waiting for answers (the overview's card). */
    pendingResults: (campaignId: number) =>
      ["campaign", campaignId, "battles", "pending-results"] as const,
    /** Prefix of everything cached for one battle the pages are showing. */
    battle: (campaignId: number, battleId: number) =>
      ["campaign", campaignId, "battle", battleId] as const,
    /** One battle's state (battle, participants, events), patched from its socket messages. */
    battleState: (campaignId: number, battleId: number) =>
      ["campaign", campaignId, "battle", battleId, "state"] as const,
    /** Its preset: what the published campaign it plays dictates, and where it departs from that. */
    preset: (campaignId: number) => ["campaign", campaignId, "preset"] as const,
    /** The chart the post-game explores by, with its places and their rules text (apps/exploration). */
    explorationChart: (campaignId: number) => ["campaign", campaignId, "exploration"] as const,
    /** The charts the campaign may pick between (Settings → Exploration). */
    explorationCharts: (campaignId: number) =>
      ["campaign", campaignId, "exploration", "charts"] as const,
    /** The plots the campaign plays with, each whole (apps/plots). */
    plots: (campaignId: number) => ["campaign", campaignId, "plots"] as const,
    /** One plot with its scoring and its ladder, open in the editor. */
    plotEntry: (campaignId: number, plotId: number) =>
      ["campaign", campaignId, "plots", "entry", plotId] as const,
    /** Every plot the campaign can see, for Settings → Plots to pick from. */
    plotCatalogue: (campaignId: number) => ["campaign", campaignId, "plots", "catalogue"] as const,
    /** The campaign's list of scenarios with their weights (apps/scenarios). */
    scenarios: (campaignId: number) => ["campaign", campaignId, "scenarios"] as const,
    /** Every scenario the campaign can see, for Add scenario to pick from. */
    scenarioCatalogue: (campaignId: number) =>
      ["campaign", campaignId, "scenario-catalogue"] as const,
    /** One scenario whole (a battle's scenario). */
    scenarioEntry: (campaignId: number, scenarioId: number) =>
      ["campaign", campaignId, "scenario-catalogue", scenarioId] as const,
    /** The postbattle rules, the same for every battle of the campaign (broadcasts may omit them). */
    battleRules: (campaignId: number) => ["campaign", campaignId, "battle-rules"] as const,
    /** Every participant's roster for one battle (the start snapshot once it has started). */
    battleRosters: (campaignId: number, battleId: number) =>
      ["campaign", campaignId, "battle", battleId, "rosters"] as const,
    /** Your own warband in the campaign (the list endpoint's first row, or null). */
    myWarband: (campaignId: number) => ["campaign", campaignId, "warband", "mine"] as const,
    /** Prefix of everything cached for one warband. */
    warband: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId] as const,
    /** The warband page in one entry: warband, summary, capabilities and the unit lists. */
    warbandSheet: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "sheet"] as const,
    /** What the warband can usually buy, hire and learn (the server decides: who-can/). */
    warbandWhoCan: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "who-can"] as const,
    /** Its template as the hire screens read it: the variant applied, what it has of each fighter. */
    warbandHireTemplate: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "template"] as const,
    /** The skill lists its heroes hold, which a henchman promoted by Lad's Got Talent picks from. */
    talentSkillLists: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "talent-skill-lists"] as const,
    /** Its own rules, for a page that doesn't hold its sheet (the battle Rules sheet). */
    warbandRules: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "rules"] as const,
    /** A warband type's template in outline, for the raise screen (the variant picked). */
    raiseOutline: (campaignId: number, warbandTypeId: number, variant: string) =>
      ["campaign", campaignId, "raise-outline", warbandTypeId, variant] as const,
    /** A summary read that refreshes the sheet's summary after a write (never observed). */
    warbandSummary: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "summary"] as const,
    /** A health read that refreshes the sheet's health check after a write (never observed). */
    warbandHealth: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "health"] as const,
    /** One unit's kills (its open card's Kills list), by its card key ("hero-12"). */
    unitKills: (campaignId: number, warbandId: number, unitKey: string) =>
      ["campaign", campaignId, "warband", warbandId, "kills", unitKey] as const,
    warbandStash: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "stash"] as const,
    /** The warband's ledger, as the Treasury tab lists it. */
    /** Its last ten ended battles (the header's Record window). */
    warbandRecord: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "record"] as const,
    /** Every ended battle (the Battles tab). */
    warbandBattles: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "battles"] as const,
    /** Its dead (the Fallen tab). */
    warbandFallen: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "fallen"] as const,
    /** One of them, opened on the Battles tab with its notes. */
    warbandBattle: (campaignId: number, warbandId: number, battleId: number) =>
      ["campaign", campaignId, "warband", warbandId, "battles", battleId] as const,
    warbandStillToDo: (campaignId: number, warbandId: number, battleId: number) =>
      ["campaign", campaignId, "warband", warbandId, "battles", battleId, "still-to-do"] as const,
    warbandTreasury: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "treasury"] as const,
    /** The warband's log entries, as the Logs tab lists them. */
    warbandLogs: (campaignId: number, warbandId: number) =>
      ["campaign", campaignId, "warband", warbandId, "logs"] as const,
    /** One trade request between two players of the campaign. */
    trade: (campaignId: number, requestId: string) =>
      ["campaign", campaignId, "trade", requestId] as const,
    /** Your open trades in the campaign (pending or accepted), for resuming one. */
    openTrades: (campaignId: number) => ["campaign", campaignId, "trades", "open"] as const,
  },
};
