import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, Library } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { MENU_CONTENT, MENU_ITEM } from "@/components/ui/more-menu";
import { cn } from "@/lib/utils";

import { CONTENT_KINDS, workshopPath } from "../paths";
import { originState, type WorkshopOrigin } from "../workshop-focus";

/**
 * A workshop warband's or list's Reference (William, 7 Dec 2026: "seeing the other references Is
 * useful though but maybe make the flow more intuitive?"): the workshop's catalogue pages, each
 * opened with the way back to the warband or list it came from.
 */
export default function ReferenceMenu({
  workshopId,
  from,
  className,
}: {
  workshopId: number;
  from: WorkshopOrigin;
  className?: string;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="secondary" size="lg" className={className}>
          <Library aria-hidden="true" className="text-accent-text" />
          Reference
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className={MENU_CONTENT}>
          {CONTENT_KINDS.map(({ path, label, icon: Icon }) => (
            <DropdownMenu.Item key={path} asChild>
              <Link
                to={workshopPath(workshopId, path)}
                state={originState(from)}
                className={cn(MENU_ITEM, "gap-2.5")}
              >
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-accent-text" />
                {label}
              </Link>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
