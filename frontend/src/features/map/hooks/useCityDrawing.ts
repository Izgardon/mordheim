import { useEffect, useState } from "react";

import { cityDrawing, type CityDrawing } from "../art/drawing";

let made: CityDrawing | null = null;
let making: Promise<CityDrawing> | null = null;

/** The drawing, made once: in a worker where the browser has them, else here. */
function make(): Promise<CityDrawing> {
  making ??= new Promise((resolve) => {
    const worker = new Worker(new URL("../art/drawing.worker.ts", import.meta.url), {
      type: "module",
    });
    const done = (drawing: CityDrawing) => {
      worker.terminate();
      made = drawing;
      resolve(drawing);
    };
    worker.onmessage = (event: MessageEvent<CityDrawing>) => done(event.data);
    worker.onerror = () => done(cityDrawing());
    worker.postMessage(null);
  });
  return making;
}

/**
 * The city's drawing for the map's art: the sheet shows at once and the city a moment later, made
 * off the page's thread on first use and kept for the session (without workers, as in the tests,
 * it is made at once).
 */
export function useCityDrawing(wanted: boolean) {
  const [drawing, setDrawing] = useState<CityDrawing | null>(() =>
    wanted ? (made ?? (typeof Worker === "undefined" ? cityDrawing() : null)) : null
  );
  useEffect(() => {
    if (!wanted || drawing) return;
    let live = true;
    void make().then((ready) => {
      if (live) setDrawing(ready);
    });
    return () => {
      live = false;
    };
  }, [wanted, drawing]);
  return wanted ? drawing : null;
}
