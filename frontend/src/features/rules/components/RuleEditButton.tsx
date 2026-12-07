import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * A rule's or chart's Edit in its modal, the same quiet key as the moves beside it (William, 7 Dec
 * 2026: "edit button in all rule modals for each rule should just match the move left and right
 * button style, the big button there doesnt look good"). A dialog's trigger, so it takes a ref.
 */
const RuleEditButton = forwardRef<
  HTMLButtonElement,
  { title: string } & ComponentPropsWithoutRef<typeof Button>
>(({ title, ...props }, ref) => (
  <Button ref={ref} variant="ghost" className="min-h-10" aria-label={`Edit ${title}`} {...props}>
    <Pencil aria-hidden="true" />
    Edit
  </Button>
));
RuleEditButton.displayName = "RuleEditButton";

export default RuleEditButton;
