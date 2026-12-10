import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The web's side strip, held under the top as the page scrolls (William, 10 Dec 2026), so the sides
 * stay a tap away and a strike at a side not shown has its chip to land on. It is clear over the
 * page's ground until it sticks, then takes the page's colour so the cards pass under it (William:
 * "the black bar looks weird as not full width").
 */
export default function StickyStrip({ children }: { children: ReactNode }) {
  const marker = useRef<HTMLDivElement | null>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const node = marker.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <div ref={marker} aria-hidden="true" className="h-px -mb-px" />
      <div
        data-stuck={stuck ? "" : undefined}
        className={cn("sticky top-0 z-10 border-b border-line py-1", stuck && "bg-page")}
      >
        {children}
      </div>
    </>
  );
}
