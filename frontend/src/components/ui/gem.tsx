import { useId } from "react";

import { cn } from "@/lib/utils";

/**
 * An ember: a small hot coal cut as a lozenge, marking the one selected thing (the current tab,
 * the current nav item, the open card, your own side in a battle). It took wyrdstone green's place
 * (William, 6 Dec 2026: "let's drop the green too for it"): hot at its heart, dark at its rim, never
 * a glow. Decoration only: whatever it marks says so itself (aria-selected, aria-current,
 * aria-expanded).
 */
export function Gem({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      data-gem=""
      viewBox="0 0 14 14"
      className={cn("inline-block h-[9px] w-[9px] shrink-0", className)}
    >
      <defs>
        <radialGradient id={id} cx=".4" cy=".35" r=".75">
          <stop offset="0" style={{ stopColor: "var(--ember-hi)" }} />
          <stop offset=".5" style={{ stopColor: "var(--ember)" }} />
          <stop offset="1" style={{ stopColor: "var(--ember-deep)" }} />
        </radialGradient>
      </defs>
      <path
        d="M7 .8 13.2 7 7 13.2.8 7Z"
        fill={`url(#${id})`}
        strokeWidth=".8"
        style={{ stroke: "var(--iron-dark)" }}
      />
      <path
        d="M7 .8 7 13.2M.8 7H13.2"
        strokeWidth=".4"
        opacity=".6"
        style={{ stroke: "var(--ember-deep)" }}
      />
    </svg>
  );
}

/** A brass lozenge: the mark before a section's heading. */
export function Lozenge({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 10 10"
      className={cn("inline-block h-[7px] w-[7px] shrink-0", className)}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ecd09a" />
          <stop offset="1" stopColor="#6b5233" />
        </linearGradient>
      </defs>
      <path d="M5 .5 9.5 5 5 9.5.5 5Z" fill={`url(#${id})`} stroke="#120e0a" strokeWidth=".6" />
    </svg>
  );
}
