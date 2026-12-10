import { useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";

import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

/**
 * A code to share (a campaign's join code, a workshop's share code) in mono capitals, with one copy
 * button that ticks for a moment once it is on the clipboard: the code, or the link to its page
 * where it has one (William, 10 Dec 2026: "Does it need both copy buttons?"), which an import takes
 * as well as the code.
 */
export function CopyCode({
  code,
  label,
  link,
  className,
  buttonClassName,
}: {
  code: string;
  /** What the code is, for the button ("join code", "share code"). */
  label: string;
  /** The page the code opens (a shared warband's or list's), copied in its place. */
  link?: string;
  className?: string;
  /** The copy button's size where it sits beside full-height keys (a warband header's 44 px). */
  buttonClassName?: string;
}) {
  const [copied, setCopied] = useState(false);
  const what = link ? "link" : label;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link ?? code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className={cn("flex shrink-0 items-center gap-2.5", className)}>
      <span className="font-mono text-sm font-bold uppercase tracking-[0.08em] text-head">
        {code}
      </span>
      <IconButton
        aria-label={copied ? `${capitalised(what)} copied` : `Copy ${what}`}
        className={cn("h-9 w-9", buttonClassName)}
        onClick={() => void copy()}
      >
        {copied ? (
          <Check aria-hidden="true" />
        ) : link ? (
          <Link2 aria-hidden="true" />
        ) : (
          <Copy aria-hidden="true" />
        )}
      </IconButton>
    </div>
  );
}

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
