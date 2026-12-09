// The page a shared warband or list is opened at (/w/<code>, /l/<code>; vercel.json routes them
// here): the app's own index.html, its head and root rewritten to name what the code shares
// (_share-head.js), so link previews and crawlers read it. A code that shares nothing answers 404
// with the page unchanged, as does any failure to read it (with 200), and the app reads the code
// itself in the browser.
import { sharePage } from "./_share-head.js";

const API = process.env.SHARE_API_URL || "https://mordheim-1.onrender.com/api";
const TIMEOUT_MS = 2500;
const PATHS = { warband: "warbands", list: "lists" };
const CODE = /^[A-Za-z0-9-]{1,16}$/;

/** The answer when it is a success, else its status (0: no answer in time). */
async function read(url, init = {}) {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return response.ok ? response : response.status;
  } catch {
    return 0;
  }
}

export default async function handler(req, res) {
  const kind = req.query.kind === "list" ? "list" : "warband";
  const code = String(req.query.code || "");
  const host = req.headers.host;
  // a protected preview lets its own page through for whoever it let in
  const page = await read(`https://${host}/index.html`, {
    headers: req.headers.cookie ? { cookie: req.headers.cookie } : {},
  });
  if (typeof page === "number") {
    res.statusCode = 502;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("This page couldn't load. Try again.");
    return;
  }
  let html = await page.text();
  // a code that shares nothing (any more) is a 404 to crawlers; the app says so in the browser
  let status = CODE.test(code) ? 200 : 404;
  if (status === 200) {
    const shared = await read(`${API}/public/${PATHS[kind]}/${encodeURIComponent(code)}/`, {
      headers: { accept: "application/json" },
    });
    const data = typeof shared === "number" ? null : await shared.json().catch(() => null);
    if (data && data.kind === kind) html = sharePage(html, kind, data);
    if (shared === 404) status = 404;
  }
  res.statusCode = status;
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.setHeader("cache-control", "public, max-age=0, s-maxage=300");
  res.end(html);
}
