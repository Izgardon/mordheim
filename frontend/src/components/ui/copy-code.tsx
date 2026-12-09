import { useState, type ReactNode } from "react";
import { Check, Copy, Link2 } from "lucide-react";

import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

/** A copy button that ticks for a moment once its text is on the clipboard. */
function CopyButton({
  text,
  label,
  icon,
  className,
}: {
  text: string;
  /** What it copies ("share code", "link"). */
  label: string;
  icon: ReactNode;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <IconButton
      aria-label={copied ? `${capitalised(label)} copied` : `Copy ${label}`}
      className={cn("h-9 w-9", className)}
      onClick={() => void copy()}
    >
      {copied ? <Check aria-hidden="true" /> : icon}
    </IconButton>
  );
}

/**
 * A code to share (a campaign's join code, a workshop's share code) in mono capitals, with a copy
 * button, and Copy link beside it where the code opens a page of its own.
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
  /** The page the code opens (a shared warband's or list's), copied by Copy link. */
  link?: string;
  className?: string;
  /** The copy buttons' size where they sit beside full-height keys (a warband header's 44 px). */
  buttonClassName?: string;
}) {
  return (
    <div className={cn("flex shrink-0 items-center gap-1.5", className)}>
      <span className="font-mono text-sm font-bold uppercase tracking-[0.08em] text-head">
        {code}
      </span>
      <CopyButton
        text={code}
        label={label}
        icon={<Copy aria-hidden="true" />}
        className={buttonClassName}
      />
      {link ? (
        <CopyButton
          text={link}
          label="link"
          icon={<Link2 aria-hidden="true" />}
          className={buttonClassName}
        />
      ) : null}
    </div>
  );
}

const capitalised = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
