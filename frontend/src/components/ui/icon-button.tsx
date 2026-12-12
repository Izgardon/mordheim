import * as React from "react";

import { Button, type ButtonProps } from "@/components/ui/button";

export type IconButtonProps = Omit<ButtonProps, "size" | "variant" | "aria-label"> & {
  /** Required: the icon is all a sighted user sees, so this is all a screen reader gets. */
  "aria-label": string;
  /** "outline" (the default) is a forged iron stud; "plain" is the icon alone, hover and all. */
  look?: "outline" | "plain";
};

/** A 44 px square button holding only an icon (close, dice, chat, more actions). */
const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ look = "outline", className, ...props }, ref) => (
    <Button
      ref={ref}
      variant={look === "outline" ? "stud" : "bare"}
      size="icon"
      className={className}
      {...props}
    />
  )
);
IconButton.displayName = "IconButton";

export { IconButton };
