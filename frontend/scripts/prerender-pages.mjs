// Writes the public pages as plain HTML at dist/<name>/index.html, so search engines, link previews
// and Google's consent-screen check read them without running the app: "What it does"
// (src/features/about/AboutPage.tsx) and the privacy policy (src/features/privacy/PrivacyPage.tsx).
// Run after `vite build` (npm run build does): it renders each page with React on the server, takes
// the built index.html for its stylesheet and fonts, drops the app's scripts (the pages run none)
// and gives each its own title, description and address. vercel.json serves each at /<name>.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const dist = join(root, "dist");
const ssrOut = join(root, "dist-ssr");

const SITE = "https://thechronicler.co.uk";
const PAGES = [
  {
    name: "about",
    entry: "src/features/about/render.tsx",
    title: "What Mordheim Chronicler does · Mordheim campaign and warband manager",
    description:
      "Mordheim Chronicler runs your Mordheim campaign in one place: warband rosters, the store, " +
      "battles, post-battle injuries and experience, the campaign map, and the rules for every " +
      "setting from Mutiny in Marienburg to Lustria.",
  },
  {
    name: "privacy",
    entry: "src/features/privacy/render.tsx",
    title: "Privacy · Mordheim Chronicler",
    description:
      "What Mordheim Chronicler stores about you, what it's used for, and how to delete your account.",
  },
];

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
    ssr: true,
    outDir: ssrOut,
    emptyOutDir: true,
    rollupOptions: {
      input: Object.fromEntries(PAGES.map((page) => [page.name, page.entry])),
      output: { entryFileNames: "[name].mjs" },
    },
  },
});

const escape = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const replaceTag = (html, pattern, tag) => {
  if (!pattern.test(html)) throw new Error(`prerender-pages: index.html has no ${pattern}`);
  return html.replace(pattern, tag);
};

let shell = readFileSync(join(dist, "index.html"), "utf8");
// the app's scripts: these pages run none
shell = shell.replace(/\s*<script type="module"[^>]*><\/script>/g, "");
shell = shell.replace(/\s*<link rel="modulepreload"[^>]*>/g, "");

for (const page of PAGES) {
  const { render } = await import(pathToFileURL(join(ssrOut, `${page.name}.mjs`)).href);
  const url = `${SITE}/${page.name}`;
  let html = replaceTag(shell, /<title>[^<]*<\/title>/, `<title>${escape(page.title)}</title>`);
  html = replaceTag(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${escape(page.description)}" />`
  );
  html = replaceTag(
    html,
    /<link rel="canonical" href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${url}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${url}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${escape(page.title)}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${escape(page.description)}" />`
  );
  html = replaceTag(html, /<div id="root"><\/div>/, `<div id="root">${render()}</div>`);

  mkdirSync(join(dist, page.name), { recursive: true });
  writeFileSync(join(dist, page.name, "index.html"), html);
  console.log(
    `prerender-pages: dist/${page.name}/index.html (${(html.length / 1024).toFixed(1)} KiB)`
  );
}

rmSync(ssrOut, { recursive: true, force: true });
