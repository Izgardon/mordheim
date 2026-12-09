// Writes the public "What it does" page (src/features/about/AboutPage.tsx) as plain HTML at
// dist/about/index.html, so search engines and link previews read it without running the app.
// Run after `vite build` (npm run build does): it renders the page with React on the server, takes
// the built index.html for its stylesheet and fonts, drops the app's scripts (the page runs none)
// and gives it its own title, description and address.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const dist = join(root, "dist");
const ssrOut = join(root, "dist-ssr");

const SITE = "https://thechronicler.co.uk";
const PAGE = {
  url: `${SITE}/about`,
  title: "What Mordheim Chronicler does · Mordheim campaign and warband manager",
  description:
    "Mordheim Chronicler runs your Mordheim campaign in one place: warband rosters, the store, " +
    "battles, post-battle injuries and experience, the campaign map, and the rules for every " +
    "setting from Mutiny in Marienburg to Lustria.",
};

await build({
  configFile: false,
  root,
  logLevel: "warn",
  plugins: [react()],
  resolve: {
    alias: {
      "@": join(root, "src"),
      "@components": join(root, "src/components/ui"),
    },
  },
  build: {
    ssr: "src/features/about/render.tsx",
    outDir: ssrOut,
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: "render.mjs" } },
  },
});

const { render } = await import(pathToFileURL(join(ssrOut, "render.mjs")).href);
const body = render();

const escape = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const replaceTag = (html, pattern, tag) => {
  if (!pattern.test(html)) throw new Error(`prerender-about: index.html has no ${pattern}`);
  return html.replace(pattern, tag);
};

let html = readFileSync(join(dist, "index.html"), "utf8");
// the app's scripts: this page runs none
html = html.replace(/\s*<script type="module"[^>]*><\/script>/g, "");
html = html.replace(/\s*<link rel="modulepreload"[^>]*>/g, "");
html = replaceTag(html, /<title>[^<]*<\/title>/, `<title>${escape(PAGE.title)}</title>`);
html = replaceTag(
  html,
  /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
  `<meta name="description" content="${escape(PAGE.description)}" />`
);
html = replaceTag(
  html,
  /<link rel="canonical" href="[^"]*"\s*\/>/,
  `<link rel="canonical" href="${PAGE.url}" />`
);
html = replaceTag(
  html,
  /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
  `<meta property="og:url" content="${PAGE.url}" />`
);
html = replaceTag(
  html,
  /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
  `<meta property="og:title" content="${escape(PAGE.title)}" />`
);
html = replaceTag(
  html,
  /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
  `<meta property="og:description" content="${escape(PAGE.description)}" />`
);
html = replaceTag(html, /<div id="root"><\/div>/, `<div id="root">${body}</div>`);

mkdirSync(join(dist, "about"), { recursive: true });
writeFileSync(join(dist, "about", "index.html"), html);
rmSync(ssrOut, { recursive: true, force: true });
console.log(`prerender-about: dist/about/index.html (${(html.length / 1024).toFixed(1)} KiB)`);
