// The no-external build loads no script from PostHog (the CSP allows none); exception autocapture
// comes as its own extension beside it.
import "posthog-js/dist/exception-autocapture";
import { posthog } from "posthog-js/dist/module.no-external";

import { scrubProperties } from "./scrub";

export type Reporter = { report: (error: unknown, where: string) => void };

/**
 * PostHog for errors and page views alone (William, 16 Dec 2026): cookieless, so nothing is kept
 * on the device and no banner is needed, no person profiles, no click autocapture, session
 * recording or surveys, and no web address leaves with its query string (`scrub.ts`). The
 * project must have cookieless mode switched on in PostHog's settings, or these events are dropped.
 */
export function startPosthog(key: string, host: string): Reporter {
  posthog.init(key, {
    api_host: host,
    defaults: "2025-05-24",
    cookieless_mode: "always",
    persistence: "memory",
    person_profiles: "never",
    capture_pageview: "history_change",
    capture_pageleave: true,
    autocapture: false,
    capture_dead_clicks: false,
    rageclick: false,
    capture_performance: false,
    capture_exceptions: true,
    disable_session_recording: true,
    disable_surveys: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    mask_personal_data_properties: true,
    before_send: (event) =>
      event ? { ...event, properties: scrubProperties(event.properties) } : event,
  });
  return {
    report: (error, where) => {
      posthog.captureException(error, { where });
    },
  };
}
