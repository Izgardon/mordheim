/** Draws the city off the page's own thread, so the map can be used while the drawing is made. */
import { cityDrawing } from "./drawing";

self.onmessage = () => self.postMessage(cityDrawing());
