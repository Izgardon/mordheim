import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Ellipsis } from "lucide-react";

import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

/** One row of a ⋯ menu: an action, or a link that opens in a new tab. */
export type MoreMenuEntry = {
  label: string;
  onSelect?: () => void;
  href?: string;
  disabled?: boolean;
};

/** A menu row, shared with the menus built on the same primitive. */
export const MENU_ITEM =
  "flex min-h-10 cursor-pointer items-center px-3 text-sm text-ink outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-accent-soft data-[highlighted]:text-head data-[disabled]:opacity-50";

/** A menu's plate. */
export const MENU_CONTENT =
  "z-[70] min-w-[220px] border border-brass-deep bg-panel p-1 bg-fill-plate shadow-float";

/** The ⋯ button and its menu (design E): a page's less frequent actions. */
export function MoreMenu({
  label,
  entries,
  className,
}: {
  /** The button's accessible name ("More warband actions"). */
  label: string;
  entries: MoreMenuEntry[];
  className?: string;
}) {
  if (!entries.length) return null;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <IconButton aria-label={label} className={cn("border-strong", className)}>
          <Ellipsis aria-hidden="true" />
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className={MENU_CONTENT}>
          {entries.map((entry) =>
            entry.href ? (
              <DropdownMenu.Item key={entry.label} asChild disabled={entry.disabled}>
                <a href={entry.href} target="_blank" rel="noreferrer" className={MENU_ITEM}>
                  {entry.label}
                </a>
              </DropdownMenu.Item>
            ) : (
              <DropdownMenu.Item
                key={entry.label}
                onSelect={entry.onSelect}
                disabled={entry.disabled}
                className={MENU_ITEM}
              >
                {entry.label}
              </DropdownMenu.Item>
            )
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
