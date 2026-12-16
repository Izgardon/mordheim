/**
 * What leaves the browser for PostHog carries no query string or fragment on any web address:
 * a sign-in's code, a reset token or an invite rides there (`/auth/callback/google?code=…`,
 * `/reset-password?token=…`). Paths keep their ids, which name nobody.
 */
const ADDRESS = /^https?:\/\//i;

export function bareAddress(value: string): string {
  return value.split("#", 1)[0].split("?", 1)[0];
}

/** Every property that is a web address, cut to its origin and path. */
export function scrubProperties(properties: Record<string, unknown>): Record<string, unknown> {
  const scrubbed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(properties)) {
    scrubbed[key] = typeof value === "string" && ADDRESS.test(value) ? bareAddress(value) : value;
  }
  return scrubbed;
}
