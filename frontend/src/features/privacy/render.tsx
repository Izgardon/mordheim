import { renderToStaticMarkup } from "react-dom/server";

import PrivacyPage from "./PrivacyPage";

/** The privacy page as HTML, for scripts/prerender-pages.mjs. */
export function render(): string {
  return renderToStaticMarkup(<PrivacyPage />);
}
