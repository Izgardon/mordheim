// What a crawler and a link preview read of a shared warband's or list's page (/w/<code>, /l/<code>):
// the app's index.html with its head naming the warband or list, and a short plain summary in the
// root for crawlers that run no script (React replaces it on mount). Pure, so vitest reads it
// (share.test.js); api/share.js fetches the page and the public JSON and calls these.

export const SITE = "https://thechronicler.co.uk";

const PREFIX = { warband: "w", list: "l" };

/** Text safe inside an element or a double-quoted attribute. */
export const escapeHtml = (text) =>
  String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** "1 hero", "3 heroes". */
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** A warband's line: "Reiklanders warband · 4 heroes, 2 henchmen groups, 1 hired sword · 487 gc". */
export function describeWarband(warband) {
  const units = [
    count(warband.heroes.length, "hero", "heroes"),
    count(warband.henchmen_groups.length, "henchmen group", "henchmen groups"),
    warband.hirelings.length ? count(warband.hirelings.length, "hired sword", "hired swords") : "",
  ].filter(Boolean);
  const kind = warband.warband_type ? `${warband.warband_type} warband` : "Warband";
  return `${kind} · ${units.join(", ")} · ${warband.cost} gc`;
}

/** A list's line: "Warband list for Reiklanders · 3 heroes, 3 henchmen · 500 gc to start". */
export function describeList(list) {
  const heroes = list.fighters.filter((fighter) => fighter.kind === "hero").length;
  const henchmen = list.fighters.filter((fighter) => fighter.kind === "henchman").length;
  const types = list.types.map((type) => type.name);
  const kind = types.length ? `Warband list for ${types.join(", ")}` : "Warband list";
  return `${kind} · ${count(heroes, "hero", "heroes")}, ${henchmen} henchmen · ${list.gold} gc to start`;
}

const items = (names) => names.map((name) => `<li>${escapeHtml(name)}</li>`).join("");

const unitName = (unit) => (unit.unit_type ? `${unit.name} (${unit.unit_type})` : unit.name);

/** The plain summary inside the root: name, line, and each unit (or fighter) by name. */
export function summaryHtml(kind, data) {
  const head = `<h1>${escapeHtml(data.name)}</h1><p>${escapeHtml(describe(kind, data))}</p>`;
  const sections =
    kind === "warband"
      ? [
          ["Heroes", data.heroes.map(unitName)],
          ["Henchmen", data.henchmen_groups.map(unitName)],
          ["Hired swords", data.hirelings.map(unitName)],
        ]
      : [
          ["Heroes", data.fighters.filter((f) => f.kind === "hero").map((f) => f.name)],
          [
            "Henchmen",
            data.fighters.filter((f) => f.kind === "henchman").map((f) => f.plural || f.name),
          ],
        ];
  const body = sections
    .filter(([, names]) => names.length)
    .map(([title, names]) => `<h2>${title}</h2><ul>${items(names)}</ul>`)
    .join("");
  return `<main>${head}${body}</main>`;
}

const describe = (kind, data) => (kind === "warband" ? describeWarband(data) : describeList(data));

/** Replaces the first tag a pattern finds; leaves the page as it was when there is none. */
const swap = (html, pattern, tag) => html.replace(pattern, () => tag);

/** The page's head naming this warband or list, and its summary in the root. */
export function sharePage(html, kind, data) {
  const url = `${SITE}/${PREFIX[kind]}/${encodeURIComponent(data.share_code)}`;
  const title = escapeHtml(`${data.name} · Mordheim Chronicler`);
  const description = escapeHtml(describe(kind, data));
  let page = html;
  page = swap(page, /<title>[^<]*<\/title>/, `<title>${title}</title>`);
  page = swap(
    page,
    /<meta\s+name="description"[^>]*>/,
    `<meta name="description" content="${description}" />`
  );
  page = swap(page, /<link\s+rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`);
  page = swap(
    page,
    /<meta\s+property="og:url"[^>]*>/,
    `<meta property="og:url" content="${url}" />`
  );
  page = swap(
    page,
    /<meta\s+property="og:title"[^>]*>/,
    `<meta property="og:title" content="${title}" />`
  );
  page = swap(
    page,
    /<meta\s+property="og:description"[^>]*>/,
    `<meta property="og:description" content="${description}" />`
  );
  page = swap(page, /<div id="root"><\/div>/, `<div id="root">${summaryHtml(kind, data)}</div>`);
  return page;
}
