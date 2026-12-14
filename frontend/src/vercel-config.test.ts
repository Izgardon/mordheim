import { describe, expect, it } from "vitest";

import vercel from "../vercel.json";

type Route = {
  src?: string;
  dest?: string;
  handle?: string;
  headers?: Record<string, string>;
  continue?: boolean;
};

const routes = vercel.routes as Route[];
const securityHeaders = routes[0]?.headers ?? {};
const csp = securityHeaders["Content-Security-Policy"] ?? "";
const directive = (name: string) =>
  csp
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `)) ?? "";

describe("vercel.json", () => {
  it("keeps the routes valid: headers continue, then the filesystem, the public pages, then the SPA fallback", () => {
    expect(routes[0]).toMatchObject({ src: "/(.*)", continue: true });
    expect(routes.findIndex((route) => route.handle === "filesystem")).toBe(routes.length - 6);
    expect(routes.slice(-5, -3)).toEqual([
      { src: "/about/?", dest: "/about/index.html" },
      { src: "/privacy/?", dest: "/privacy/index.html" },
    ]);
    expect(routes[routes.length - 1]).toEqual({ src: "/.*", dest: "/index.html" });
  });

  it("opens a shared warband or list through the function that names it for link previews", () => {
    const destFor = (path: string) => {
      const route = routes
        .slice(routes.findIndex((entry) => entry.handle === "filesystem") + 1)
        .find((entry) => entry.src && new RegExp(`^${entry.src}$`).test(path));
      return route?.dest && path.replace(new RegExp(`^${route.src}$`), route.dest);
    };
    expect(destFor("/w/8ZE7Y3HD")).toBe("/api/share?kind=warband&code=8ZE7Y3HD");
    expect(destFor("/l/NIGHTW22/")).toBe("/api/share?kind=list&code=NIGHTW22");
    expect(destFor("/w/8ZE7Y3HD/more")).toBe("/index.html");
  });

  it("sends the security headers on every response (SEC-15)", () => {
    expect(securityHeaders).toMatchObject({
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Content-Type-Options": "nosniff",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    });
    // Enforced, after a browser check of every page found no violation (battle and polish).
    expect(securityHeaders).not.toHaveProperty("Content-Security-Policy-Report-Only");
    expect(directive("default-src")).toBe("default-src 'self'");
    expect(directive("script-src")).toBe("script-src 'self'");
    expect(directive("object-src")).toBe("object-src 'none'");
    expect(directive("frame-ancestors")).toBe("frame-ancestors 'none'");
  });

  it("lets the CSP through for the app's real origins", () => {
    // Scripts from the app only: the 3D dice (and their WebAssembly) are gone.
    expect(directive("script-src")).not.toContain("'wasm-unsafe-eval'");
    expect(directive("connect-src")).toContain("https://mordheim-1.onrender.com");
    expect(directive("connect-src")).toContain("wss://*.pusher.com");
    // The service worker is the app's only worker (lib/pwa/).
    expect(directive("worker-src")).toBe("worker-src 'self'");
    expect(directive("img-src")).toContain("data:");
    // The fonts come with the build (index.css), so no font host is let in.
    expect(directive("style-src")).toBe("style-src 'self' 'unsafe-inline'");
    expect(directive("font-src")).toBe("font-src 'self' data:");
    // The landing video embeds YouTube's no-cookie player (decision 5), the only frame the app has.
    expect(directive("frame-src")).toBe("frame-src https://www.youtube-nocookie.com");
  });

  it("serves sw.js and the manifest uncached, so a new worker is found at once", () => {
    const headersFor = (path: string) =>
      routes
        .filter((route) => route.headers && route.src && new RegExp(`^${route.src}$`).test(path))
        .reduce<Record<string, string>>((all, route) => ({ ...all, ...route.headers }), {});

    expect(headersFor("/sw.js")["cache-control"]).toBe("no-cache");
    expect(headersFor("/push-sw.js")["cache-control"]).toBe("no-cache"); // the worker's push handlers
    expect(headersFor("/manifest.webmanifest")).toMatchObject({
      "content-type": "application/manifest+json",
      "cache-control": "no-cache",
    });
    // the hashed build files stay immutable, which the worker's precache relies on
    expect(headersFor("/assets/index-DHX6NgHg.js")["cache-control"]).toContain("immutable");
    expect(
      headersFor("/assets/eb-garamond-latin-600-normal-4f0koTD-.woff2")["cache-control"]
    ).toContain("immutable");
  });
});
