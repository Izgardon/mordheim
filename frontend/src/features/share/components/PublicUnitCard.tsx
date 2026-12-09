import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { UNIT_MARKER_ICONS, type SpecialKind } from "@/components/ui/game-icons";
import { StatStrip } from "@/components/ui/stat-strip";
import ItemRuleBlock from "@/features/items/components/ItemRuleBlock";
import { RuleBlock } from "@/features/reference/ReferenceDetail";
import { spellDifficulty } from "@/features/warbands/components/roster/advance/advance-table";
import {
  kindMetal,
  kindText,
  unitEdge,
  unitMarker,
  unitTypeLine,
} from "@/features/warbands/components/roster/unit-view";
import { cn } from "@/lib/utils";

import {
  asRosterUnit,
  publicCount,
  publicFacts,
  publicKit,
  publicProfile,
  publicXp,
  type PublicEntry,
} from "../public-unit";
import type { PublicWarband } from "../types";

const CAPTION = "font-semibold text-brass";

/** One labelled line, opened to read its rules where it has any. */
function Line({ label, text, children }: { label: string; text: string; children?: ReactNode }) {
  if (!text) return null;
  const head = (
    <>
      <span className={CAPTION}>{label}:</span> {text}
    </>
  );
  if (!children) return <p className="m-0 text-[14px] leading-snug text-ink">{head}</p>;
  return (
    <details className="group text-[14px] leading-snug text-ink">
      <summary className="cursor-pointer marker:text-brass">{head}</summary>
      <div className="mt-2 flex flex-col gap-2.5 pb-1">{children}</div>
    </details>
  );
}

/**
 * A unit on a shared warband's page, read only: his marker and name in his kind's metal, what he
 * is, his profile, then his kit, skills, spells and rules, each opened to read what it does, a
 * group's models, his advances and his XP.
 */
export default function PublicUnitCard({
  entry,
  itemNames,
}: {
  entry: PublicEntry;
  itemNames: PublicWarband["item_names"];
}) {
  const roster = asRosterUnit(entry);
  const { unit } = entry;
  const marker = unitMarker(roster);
  const Marker = UNIT_MARKER_ICONS[marker];
  const metal = kindText(roster);
  const count = publicCount(entry);
  const kit = publicKit(entry, itemNames);
  const xp = publicXp(entry);
  const prays = "caster" in unit && unit.caster === "Priest";
  const facts = [unitTypeLine(roster), ...publicFacts(entry)].filter(Boolean);

  return (
    <Card
      as="article"
      aria-label={unit.name}
      data-kind-metal={kindMetal(roster)}
      className={cn("flex min-w-0 flex-col gap-2.5 p-4 max-[960px]:p-3", unitEdge(roster))}
    >
      <header className="flex min-w-0 items-start gap-2.5">
        <Marker aria-hidden="true" className={cn("mt-1 h-5 w-5 shrink-0", metal)} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="m-0 flex flex-wrap items-center gap-x-2 break-words font-display text-[19px] font-semibold leading-tight text-head max-[960px]:text-[17px]">
            {unit.name}
            {count ? (
              <span className="inline-flex min-h-[22px] items-center border border-iron-hi bg-fill-iron px-1.5 font-mono text-[13px] font-semibold leading-none text-text2 shadow-key">
                {count}
              </span>
            ) : null}
          </h3>
          <p className={cn("m-0 text-[13px] leading-tight", metal)}>{facts.join(" · ")}</p>
        </div>
      </header>
      <StatStrip values={publicProfile(entry)} />
      <div className="flex flex-col gap-1.5">
        <Line label="Kit" text={kit.line}>
          {kit.items.some(({ item }) => item.rules?.length)
            ? kit.items.flatMap(({ item, label }) =>
                (item.rules ?? []).map((rule) => (
                  <ItemRuleBlock key={`${label}-${rule.id}`} rule={rule} itemName={label} />
                ))
              )
            : null}
        </Line>
        <Line label="Skills" text={unit.skills.map((skill) => skill.name).join(", ")}>
          {unit.skills.map((skill, index) => (
            <RuleBlock key={index} name={skill.name}>
              {skill.description}
            </RuleBlock>
          ))}
        </Line>
        <Line
          label={prays ? "Prayers" : "Spells"}
          text={unit.spells
            .map((spell) => {
              const difficulty = spellDifficulty(spell.dc, spell.dc_change ?? 0);
              return difficulty ? `${spell.name} (${difficulty})` : spell.name;
            })
            .join(", ")}
        >
          {unit.spells.map((spell, index) => (
            <RuleBlock key={index} name={spell.name}>
              {spell.description}
            </RuleBlock>
          ))}
        </Line>
        <Line label="Rules" text={unit.specials.map((special) => special.name).join(", ")}>
          {unit.specials.map((special, index) => (
            <RuleBlock
              key={index}
              name={special.name}
              kind={special.kind as SpecialKind}
              category={special.category}
            >
              {special.description}
            </RuleBlock>
          ))}
        </Line>
        {entry.kind === "henchmen_group" ? (
          <Line label="Models" text={entry.unit.henchmen.map((member) => member.name).join(", ")} />
        ) : null}
        <Line label="Advances" text={(unit.advances ?? []).join(", ")} />
      </div>
      {xp ? (
        <p className="m-0 border-t border-line pt-2 font-mono text-[14px] text-text2">{xp}</p>
      ) : null}
    </Card>
  );
}
