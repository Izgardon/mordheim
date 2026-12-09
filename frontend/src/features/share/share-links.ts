/** What a share code opens: a warband's public page or a list's. */
export type SharedKind = "warband" | "list";

const PREFIX: Record<SharedKind, string> = { warband: "w", list: "l" };

/** The public page of a shared warband ("/w/<code>") or list ("/l/<code>"). */
export const sharedPath = (kind: SharedKind, code: string) =>
  `/${PREFIX[kind]}/${encodeURIComponent(code)}`;

/** The link to share: the public page on this site's own address. */
export const shareLink = (kind: SharedKind, code: string, origin = window.location.origin) =>
  `${origin}${sharedPath(kind, code)}`;
