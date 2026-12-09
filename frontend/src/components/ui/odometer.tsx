import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import { whenAnimationEnds } from "@/lib/motion/play-once";
import { longestColumn, odometerColumns, stripOffset } from "@/lib/motion/odometer";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

type Roll = { from: string; to: string; id: number };

/**
 * A counter whose changed digits roll into place (gold, rating, a resource, XP): each on its own
 * strip of ten, over a time that grows with how far it turns (styles/motion.css). At rest, and
 * whenever nothing animates (reduced motion, tests), it is the plain text; while it rolls, a
 * screen reader reads the number once, from a visually hidden copy, the moving digits hidden.
 */
export function Odometer({ value }: { value: number | string }) {
  const text = String(value);
  const [shown, setShown] = useState(text);
  const [roll, setRoll] = useState<Roll | null>(null);
  if (shown !== text) {
    setShown(text);
    const moves = longestColumn(odometerColumns(shown, text)) >= 0;
    setRoll(moves ? { from: shown, to: text, id: (roll?.id ?? 0) + 1 } : null);
  }
  const longest = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!roll) return;
    const el = longest.current;
    if (!el) {
      setRoll(null);
      return;
    }
    return whenAnimationEnds(el, () => setRoll((now) => (now?.id === roll.id ? null : now)));
  }, [roll]);

  if (!roll || roll.to !== text) return <>{text}</>;
  const columns = odometerColumns(roll.from, roll.to);
  const last = longestColumn(columns);
  return (
    <span key={roll.id}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {columns.map((column, index) =>
          column.kind === "static" || column.steps === 0 ? (
            <span key={index}>{column.kind === "static" ? column.char : column.to}</span>
          ) : (
            <span key={index} className="motion-odo-col">
              <span className="invisible">{column.to}</span>
              <span className="motion-odo-clip">
                <span
                  ref={index === last ? longest : undefined}
                  className="motion-odo-strip"
                  style={
                    {
                      "--odo-from": stripOffset(column.from),
                      "--odo-to": stripOffset(column.to),
                      "--odo-steps": column.steps,
                    } as CSSProperties
                  }
                >
                  {DIGITS.map((digit) => (
                    <span key={digit}>{digit}</span>
                  ))}
                </span>
              </span>
            </span>
          )
        )}
      </span>
    </span>
  );
}
