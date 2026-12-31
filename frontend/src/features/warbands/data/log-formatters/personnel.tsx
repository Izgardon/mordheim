import { payloadOf, renderDiceBadge, type LogFormatter } from "./badges";

type SeriousInjuryPayload = {
  unit_name?: string;
  roll_type?: string | null;
  rolls?: number[];
  result_code?: string | null;
  result_label?: string | null;
  applied?: boolean;
  apply_by_hand?: boolean;
  /** A Mutation's follow-up on the random mutation table: its D66, the result and its special. */
  mutation?: { rolls?: number[]; result_code?: string; name?: string; special?: string };
  /** Madness's follow-up D6 and the special it gives. */
  madness?: { rolls?: number[]; result_code?: string; special?: string };
};

/** "Fangs", or "Mace Tail (Spiked Tail)" where the result gives a special of another name. */
const mutationName = (mutation: NonNullable<SeriousInjuryPayload["mutation"]>) => {
  const name = mutation.name?.trim() || "";
  const special = mutation.special?.trim() || "";
  const gives = special && special !== name ? ` (${special})` : "";
  return `${name || special}${gives}`;
};

type StatsKeptPayload = {
  unit_name?: string;
  changes?: Record<string, { before?: unknown; after?: unknown } | null>;
};

const STAT_ABBREVIATIONS: Record<string, string> = {
  movement: "M",
  weapon_skill: "WS",
  ballistic_skill: "BS",
  strength: "S",
  toughness: "T",
  wounds: "W",
  initiative: "I",
  attacks: "A",
  leadership: "Ld",
  armour_save: "AS",
};

const statValue = (value: unknown) =>
  value === null || value === undefined || value === "" ? "-" : String(value);

/** Battle stat changes made permanent by the Keep tick (SEC-10, decision 6). */
const statsKept: LogFormatter = (log) => {
  const payload = payloadOf<StatsKeptPayload>(log);
  const changes = Object.entries(payload.changes ?? {})
    .map(([stat, change]) =>
      change
        ? `${STAT_ABBREVIATIONS[stat] ?? stat} ${statValue(change.before)} → ${statValue(change.after)}`
        : null
    )
    .filter((entry): entry is string => entry !== null);
  return `${payload.unit_name || "A unit"} kept the battle's stat changes${
    changes.length > 0 ? `: ${changes.join(", ")}` : ""
  }.`;
};

type HirelingPersonnelPayload = { name?: string; type?: string };

const seriousInjury: LogFormatter = (log) => {
  const payload = payloadOf<SeriousInjuryPayload>(log);
  const unitName = payload.unit_name || "A unit";
  const rollTypeRaw =
    typeof payload.roll_type === "string" ? payload.roll_type.trim().toUpperCase() : "";
  const rolls = Array.isArray(payload.rolls)
    ? payload.rolls
        .map((value) => Number(value))
        .filter((value): value is number => Number.isFinite(value))
    : [];
  const resultCode = typeof payload.result_code === "string" ? payload.result_code.trim() : "";
  const resultLabel = typeof payload.result_label === "string" ? payload.result_label.trim() : "";

  if (!rollTypeRaw && rolls.length === 0 && !resultCode && !resultLabel) {
    return `${unitName} rolled for a serious injury.`;
  }
  // a D66 reads as its result ("55"), never its two dice ("5, 5")
  const rolled = resultCode || (rolls.length ? rolls.join(", ") : "");
  const result = resultLabel || resultCode;

  return (
    <span>
      {unitName} rolled {rolled ? <>{rolled} </> : null}
      {rollTypeRaw ? <>on {renderDiceBadge(rollTypeRaw)} </> : null}for a serious injury
      {result ? `: ${result}` : ""}
      {payload.mutation ? (
        <>
          , then {payload.mutation.result_code ?? ""} on {renderDiceBadge("D66")} for the mutation:{" "}
          {mutationName(payload.mutation)}
        </>
      ) : null}
      {payload.madness ? (
        <>
          , then {payload.madness.result_code ?? ""} on {renderDiceBadge("D6")} for the madness:{" "}
          {payload.madness.special ?? ""}
        </>
      ) : null}
      .{payload.apply_by_hand ? " Apply this on his card." : ""}
    </span>
  );
};

/**
 * "Hired Grukk the Ogre Bodyguard" / "Dismissed …" for a hired sword joining or leaving; one named
 * for his type (a hire keeping the default name) is named once: "Hired Old Prospector".
 */
const unitMove =
  (verb: string, kind: string): LogFormatter =>
  (log) => {
    const payload = payloadOf<HirelingPersonnelPayload>(log);
    const name = payload.name || `a ${kind}`;
    const type = payload.type || "";
    return !type || name === type ? `${verb} ${name}.` : `${verb} ${name} the ${type}.`;
  };

type MissingPayload = { name?: string; games?: number; reason?: string };

/** "Pieter Kalb will miss 2 games (Deep wound).", set in edit mode or by an injury at finalise. */
const unitMissing: LogFormatter = (log) => {
  const payload = payloadOf<MissingPayload>(log);
  const games = Number(payload.games) || 0;
  const reason = typeof payload.reason === "string" ? payload.reason.trim() : "";
  return `${payload.name || "A unit"} will miss ${games} game${games === 1 ? "" : "s"}${
    reason ? ` (${reason})` : ""
  }.`;
};

/** "Pieter Kalb is back.": back from missing games (counted down, or cleared in edit mode). */
const unitReturns: LogFormatter = (log) =>
  `${payloadOf<MissingPayload>(log).name || "A unit"} is back.`;

type RecruitPayload = { name?: string; type?: string };

/** "Formed Verminkin Pack (Verminkin).", once when the group is named for its type: "Formed Giant Rats." */
const groupFormed =
  (verb: string): LogFormatter =>
  (log) => {
    const { name, type } = payloadOf<RecruitPayload>(log);
    const called = name || type || "a henchmen group";
    return type && type !== called ? `${verb} ${called} (${type}).` : `${verb} ${called}.`;
  };

type GroupBatchPayload = { name?: string; count?: number };

/** The heading over several henchmen recruited into one group in one save. */
const henchmenBatch: LogFormatter = (log) => {
  const { name, count } = payloadOf<GroupBatchPayload>(log);
  const many = Number(count) || 0;
  return `Recruited ${many > 1 ? `${many} henchmen` : "henchmen"} into ${name || "a group"}.`;
};

/** Injuries, missing games, and units joining or leaving (a henchman's recruit uses its template). */
export const PERSONNEL_FORMATTERS: Record<string, LogFormatter> = {
  "personnel:serious_injury": seriousInjury,
  "personnel:stats_kept": statsKept,
  "personnel:unit_missing": unitMissing,
  "personnel:unit_returns": unitReturns,
  "personnel:new_henchmen_group_batch": henchmenBatch,
  "personnel:new_henchmen_group": groupFormed("Formed"),
  "personnel:remove_henchmen_group": groupFormed("Disbanded"),
  "personnel:new_hero": unitMove("Recruited", "hero"),
  "personnel:remove_hero": unitMove("Dismissed", "hero"),
  "personnel:new_hireling": unitMove("Hired", "hired sword"),
  "personnel:remove_hireling": unitMove("Dismissed", "hired sword"),
};
