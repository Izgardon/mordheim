import type { ReactNode } from "react";

import { ENTRY_BODY, ENTRY_SUB, ENTRY_TITLE } from "@/components/ui/entry-text";
import { SpecialIcon, type SpecialCategory, type SpecialKind } from "@/components/ui/game-icons";
import { RuleTableView } from "@/features/items/components/ItemRuleBlock";
import { cn } from "@/lib/utils";

import { ruleTextParts } from "./rule-text";

type ReferenceDetailProps = {
  /** The web's heading: the name again, big, with its kind line. */
  title?: string;
  kind?: string;
  isMobile: boolean;
  /** The web's right-hand column (Get this item, who can buy, source); under the rules on a phone. */
  aside?: ReactNode;
  children: ReactNode;
};

/**
 * An open row (E-Web-Items): the rules on the left, the actions and who can use it on the right;
 * on a phone everything in one column under the row, each part exactly the row's width. (A
 * wrapping column flexbox sized its parts to their content instead, so one long unwrappable line,
 * a template's rule pills, made the whole open row wider than the phone: William, 23 Nov 2026.)
 */
export function ReferenceDetail({ title, kind, isMobile, aside, children }: ReferenceDetailProps) {
  return (
    <div
      className={cn(
        "flex break-words",
        !isMobile &&
          "flex-wrap items-start gap-x-10 gap-y-5 border-t border-accent-line bg-panel px-6 pb-6 pt-5 shadow-[inset_2px_0_0_var(--color-accent)] [--nest-l:22px]",
        // a nested list reaches out to the band and, with nothing beside it, the right edge
        !isMobile && (aside ? "[--nest-r:0px]" : "[--nest-r:24px]"),
        isMobile && "flex-col gap-3"
      )}
    >
      <div
        className={cn("flex min-w-0 flex-col gap-3.5", isMobile ? "w-full" : "flex-[999_1_520px]")}
      >
        {!isMobile && title ? (
          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1.5">
            <h2 className={cn("m-0 font-display text-[26px] leading-tight", ENTRY_TITLE)}>
              {title}
            </h2>
            {kind ? <span className={cn("text-[15px]", ENTRY_SUB)}>{kind}</span> : null}
          </div>
        ) : null}
        {children}
      </div>
      {aside ? (
        <div
          className={cn(
            "flex min-w-0 flex-col gap-5",
            isMobile ? "w-full gap-3" : "flex-[1_1_300px]"
          )}
        >
          {aside}
        </div>
      ) : null}
    </div>
  );
}

/** The italic fluff line under a heading: the book serif's italic, never the carved capitals. */
export function Flavour({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 max-w-[68ch] whitespace-pre-line font-sans text-[15px] italic leading-normal text-prose">
      {children}
    </p>
  );
}

/** A row of key figures (Range, Strength, Cost): a ruled strip. */
export function FactLine({ facts }: { facts: { label: string; value: ReactNode }[] }) {
  if (!facts.length) return null;
  return (
    <dl className="m-0 flex flex-wrap gap-x-7 gap-y-1.5 border-y border-line py-2.5">
      {facts.map((fact) => (
        <div key={fact.label} className="flex items-baseline gap-2">
          <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-brass">
            {fact.label}
          </dt>
          <dd className="m-0 font-mono text-[13px] text-ink">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * One named rule and its text (a property, a special, a spell's effect); a special shows its
 * category's icon in its kind's colour.
 */
export function RuleBlock({
  name,
  kind,
  category,
  children,
}: {
  name: ReactNode;
  /** A special's kind (boon, bane or trait). */
  kind?: SpecialKind;
  /** A special's category (an aura when it has none). */
  category?: SpecialCategory;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-line pt-2.5 first:border-t-0 first:pt-0">
      <h3 className={cn("m-0 flex items-center gap-1.5 text-[15px]", ENTRY_TITLE)}>
        {kind ? <SpecialIcon category={category} kind={kind} /> : null}
        {name}
      </h3>
      {typeof children === "string" ? (
        <RuleText text={children} />
      ) : children ? (
        <div className={cn("max-w-[72ch] whitespace-pre-line text-sm", ENTRY_BODY)}>{children}</div>
      ) : null}
    </div>
  );
}

/** A rule's text, its tables written as lines of cells shown as tables (`ruleTextParts`). */
function RuleText({ text }: { text: string }) {
  return (
    <div className="flex max-w-[72ch] flex-col gap-2 text-sm">
      {ruleTextParts(text).map((part, index) =>
        part.kind === "text" ? (
          <p key={index} className={cn("m-0 whitespace-pre-line", ENTRY_BODY)}>
            {part.text}
          </p>
        ) : (
          <div key={index} className="[&_td]:whitespace-pre-line">
            <RuleTableView table={part.table} />
          </div>
        )
      )}
    </div>
  );
}

/** A captioned block of the right-hand column: "Who can buy", "Source". */
export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="m-0 text-[11px] font-bold uppercase tracking-[0.14em] text-brass">{title}</h3>
      {children}
    </section>
  );
}

/** Small labels (who can buy, skill lists); `mine` picks out the ones that are your warband's. */
export function TagList({ tags }: { tags: { label: string; mine?: boolean }[] }) {
  if (!tags.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((tag) => (
        <span
          key={tag.label}
          className={cn(
            "border px-[7px] py-0.5 text-xs font-semibold",
            tag.mine
              ? "border-accent-line bg-accent-soft text-accent-hi"
              : "border-border text-text2"
          )}
        >
          {tag.label}
        </span>
      ))}
    </div>
  );
}
