import { renderToStaticMarkup } from "react-dom/server";

import AboutPage from "./AboutPage";

/** The "What it does" page as HTML, for scripts/prerender-pages.mjs. */
export function render(): string {
  return renderToStaticMarkup(<AboutPage />);
}
