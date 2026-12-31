import { advanceWords, payloadOf, renderDiceBadge, stop, type LogFormatter } from "./badges";

type LogRoll = { dice?: string; result?: { total?: number } };
// `{ id, label }` from the current level-up flows; older entries stored the label string itself.
type LogAdvance = string | { id?: string; label?: string };

type UnitAdvancePayload = {
  hero?: string;
  advance?: LogAdvance;
  roll1?: LogRoll;
  roll2?: LogRoll;
};

type HenchmenAdvancePayload = {
  group?: string;
  advance?: LogAdvance;
  roll1?: LogRoll;
  /** The server's own line: a promotion's "Jorg of Sharpshooters has got talent and joins the heroes." */
  message?: string;
};

// An object's label, else its id; a stored string itself; else "Advance". Never the object itself, which
// React can't render (an entry saved with an empty label crashed the Log tab).
const getAdvanceLabel = (advance: LogAdvance | undefined): string =>
  advanceWords(
    (typeof advance === "object" ? advance?.label || advance?.id : advance) || "an advance"
  );

/** A hero's or hired sword's level-up, with up to two rolls; `unknownName` names a missing unit. */
const unitAdvance =
  (unknownName: string): LogFormatter =>
  (log) => {
    const payload = payloadOf<UnitAdvancePayload>(log);
    const heroName = payload.hero || unknownName;
    const advanceLabel = getAdvanceLabel(payload.advance);
    const roll1Total = payload.roll1?.result?.total ?? null;
    const roll2Total = payload.roll2?.result?.total ?? null;
    const roll1Dice = payload.roll1?.dice;
    const roll2Dice = payload.roll2?.dice;

    if (roll1Total === null && roll2Total === null) {
      return `${heroName} levelled up and gained ${advanceLabel}.`;
    }
    if (roll2Total === null) {
      return (
        <>
          {heroName} levelled up, rolling {roll1Total} on {renderDiceBadge(roll1Dice)}, and gained{" "}
          {advanceLabel}.
        </>
      );
    }
    return (
      <>
        {heroName} levelled up, rolling {roll1Total} on {renderDiceBadge(roll1Dice)} and then{" "}
        {roll2Total} on {renderDiceBadge(roll2Dice)}, and gained {advanceLabel}.
      </>
    );
  };

const henchmenAdvance: LogFormatter = (log) => {
  const payload = payloadOf<HenchmenAdvancePayload>(log);
  if (payload.message) return stop(payload.message);
  const groupName = payload.group || "A henchmen group";
  const advanceLabel = getAdvanceLabel(payload.advance);
  const roll1Total = payload.roll1?.result?.total ?? null;
  const roll1Dice = payload.roll1?.dice;

  if (roll1Total === null) {
    return `${groupName} levelled up and gained ${advanceLabel}.`;
  }
  return (
    <>
      {groupName} levelled up, rolling {roll1Total} on {renderDiceBadge(roll1Dice)}, and gained{" "}
      {advanceLabel}.
    </>
  );
};

/** Level-ups of each unit kind. */
export const ADVANCE_FORMATTERS: Record<string, LogFormatter> = {
  "advance:hero": unitAdvance("A hero"),
  "advance:henchmen": henchmenAdvance,
  "advance:hireling": unitAdvance("A hired sword"),
};
