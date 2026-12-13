import { useId, useState, type ReactNode } from "react";
import { ChevronDown, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { SectionTitle } from "@/components/ui/section-title";
import { cn } from "@/lib/utils";

import type { SigilName } from "../../heraldry/heraldry";
import { SectionMark } from "../../heraldry/SectionMark";
import { ROSTER_DIVIDED } from "../page/warband-layout";

type RosterSectionProps = {
  title: string;
  meta: string;
  /** The add button's words on the web ("Add hero"); none: the reader can't add. */
  add?: string;
  /** On a phone the add button is a plus, and this is its name ("Add henchmen group"). */
  addName?: string;
  onAdd: () => void;
  /**
   * A phone's header (William, 25 Nov 2026): the add button a plus, then a chevron that folds the
   * section's cards away. Every visit starts with every section open.
   */
  phone?: boolean;
  /** Under a hairline: every section after the first. */
  divided?: boolean;
  /** The inline recruit form, at the top of the section while it is open (a phone's bottom sheet). */
  form?: ReactNode;
  /** Beside the add button: the heroes' Make a list for a type with none. */
  extra?: ReactNode;
  /** The raised banner's sigil, which marks the heading in place of the lozenge. */
  sigil?: SigilName | null;
  children: ReactNode;
};

/** A roster section's DOM id, which the health check scrolls to ("Hired swords": `roster-hired-swords`). */
export const rosterSectionId = (title: string) =>
  `roster-${title.toLowerCase().replace(/\s+/g, "-")}`;

/** One roster section (design E): its title and count, its add button, the inline form, the cards. */
export default function RosterSection(props: RosterSectionProps) {
  const { title, divided = false, form, children } = props;
  const [expanded, setExpanded] = useState(true);
  const listId = useId();
  const open = !props.phone || expanded;

  return (
    <section
      id={rosterSectionId(title)}
      aria-label={title}
      className={cn("flex flex-col gap-3", divided && ROSTER_DIVIDED)}
    >
      {props.phone ? (
        <PhoneHead {...props} expanded={expanded} listId={listId} onToggle={setExpanded} />
      ) : (
        <WebHead {...props} />
      )}
      {form}
      <div id={listId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}

/**
 * The section's name and count on one line: smaller and closer set on a phone, where "Hired swords"
 * and "1 of 3" once wrapped (William, 6 Dec 2026), and the count never breaks.
 */
function TitleAndMeta({
  title,
  meta,
  sigil,
}: Pick<RosterSectionProps, "title" | "meta" | "sigil">) {
  return (
    <div className="flex min-w-0 items-baseline gap-2.5 max-[960px]:gap-2">
      <SectionMark sigil={sigil} />
      <SectionTitle className="min-w-0 truncate text-[18px] uppercase tracking-[0.14em] text-head max-[960px]:text-[14px] max-[960px]:tracking-[0.08em]">
        {title}
      </SectionTitle>
      <span className="shrink-0 whitespace-nowrap text-[13px] text-faint">{meta}</span>
    </div>
  );
}

function WebHead({ title, meta, sigil, add, onAdd, form, extra }: RosterSectionProps) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <TitleAndMeta title={title} meta={meta} sigil={sigil} />
      <div className="flex flex-wrap items-baseline justify-end gap-1">
        {extra}
        {add && !form ? (
          <Button variant="secondary" size="sm" onClick={onAdd} className="h-9 gap-1.5">
            <Plus className="text-accent-text" aria-hidden="true" />
            {add}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function PhoneHead({
  title,
  meta,
  sigil,
  add,
  addName,
  onAdd,
  extra,
  expanded,
  listId,
  onToggle,
}: RosterSectionProps & { expanded: boolean; listId: string; onToggle: (open: boolean) => void }) {
  return (
    <div className="flex flex-col gap-1">
      {/* the whole heading folds the section, as its chevron does (William, 13 Dec 2026: "clicking
          the section headers should also close them"); + keeps its own click */}
      <div
        className="flex cursor-pointer items-center justify-between gap-2"
        onClick={(event) => {
          if (!(event.target as Element).closest("button")) onToggle(!expanded);
        }}
      >
        <TitleAndMeta title={title} meta={meta} sigil={sigil} />
        <div className="flex shrink-0 items-center gap-1">
          {add ? (
            <IconButton
              aria-label={addName ?? add}
              onClick={onAdd}
              // a resource's − and +'s size (William, 13 Dec 2026: "reduce the plus button size")
              className="h-8 w-8 text-accent-text"
            >
              <Plus aria-hidden="true" />
            </IconButton>
          ) : null}
          <IconButton
            look="plain"
            aria-label={title}
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => onToggle(!expanded)}
          >
            <ChevronDown
              className={cn("transition-transform", expanded && "rotate-180")}
              aria-hidden="true"
            />
          </IconButton>
        </div>
      </div>
      {extra ? <div className="flex justify-start">{extra}</div> : null}
    </div>
  );
}
