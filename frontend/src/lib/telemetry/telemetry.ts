import { POSTHOG_HOST, POSTHOG_KEY } from "@/config/env";

import type { Reporter } from "./posthog";

type Loader = () => Promise<{ startPosthog: (key: string, host: string) => Reporter }>;

let reporter: Reporter | null = null;
/** Errors caught before PostHog has loaded, sent once it has (a few at most). */
const waiting: [unknown, string][] = [];
const MOST_WAITING = 10;

/**
 * Error reporting and page analytics (PostHog), in a production build with `VITE_POSTHOG_KEY` set
 * and never otherwise: not under `npm run dev`, not in the tests. Its code loads after the page,
 * outside the entry bundle, and a failure to load costs nothing but the reports.
 */
export function startTelemetry(
  key: string = POSTHOG_KEY,
  production: boolean = import.meta.env.PROD,
  load: Loader = () => import("./posthog")
) {
  if (!production || !key || reporter) return;
  void load()
    .then(({ startPosthog }) => {
      reporter = startPosthog(key, POSTHOG_HOST);
      for (const [error, where] of waiting.splice(0)) reporter.report(error, where);
    })
    .catch(() => undefined);
}

/** An error an error boundary caught, which no browser hook sees: sent with where it was caught. */
export function reportError(error: unknown, where: string) {
  if (reporter) reporter.report(error, where);
  else if (waiting.length < MOST_WAITING) waiting.push([error, where]);
}

/** For the tests: forget the reporter and what waits. */
export function resetTelemetry() {
  reporter = null;
  waiting.splice(0);
}
