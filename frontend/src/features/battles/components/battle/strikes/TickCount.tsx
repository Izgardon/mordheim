import { useRef } from "react";

/**
 * A kill count that ticks as it changes (William, 10 Dec 2026: the killer's count ticking up): the
 * new figure drops into place as a counter's digit rolls (styles/motion.css), never on first show.
 * The battle's own, so the battle screen carries no counter shared with the warband pages.
 */
export default function TickCount({ value }: { value: number }) {
  const first = useRef(value);
  return (
    <span key={value} className={value === first.current ? undefined : "strike-tick"}>
      {value}
    </span>
  );
}
