/**
 * The banner shapes (heraldry): each hung on a 120 x 220 box from its top edge (its `cloth`, the `trim`
 * of fringe or tassels drawn in gilt, the `cords` its tassels hang by, a gilt `pole` behind it), and the
 * streamer a phone flies on a 300 x 40 box, which a few shapes share. Our own path data.
 */
export type BannerArt = {
  name: string;
  cloth: string;
  evenodd?: boolean;
  trim?: string;
  cords?: string;
  pole?: string;
  streamer: StreamerName;
};

export type StreamerArt = { cloth: string; evenodd?: boolean; trim?: string };

export const STREAMERS = {
  swallowtail: { cloth: "M0 0H300L280 20 300 40H0Z" },
  pennant: { cloth: "M0 0H272L300 20 272 40H0Z" },
  fringed: {
    cloth: "M0 0H288V40H0Z",
    trim: "M288 2h9v2h-9ZM288 6h12v2h-12ZM288 10h9v2h-9ZM288 14h12v2h-12ZM288 18h9v2h-9ZM288 22h12v2h-12ZM288 26h9v2h-9ZM288 30h12v2h-12ZM288 34h9v2h-9ZM288 38h12v2h-12Z",
  },
  tattered: { cloth: "M0 0H284L298 5 286 11 300 18 283 24 295 31 281 35 290 40H0Z", evenodd: true },
  forked: { cloth: "M0 0H300L274 10 300 20 274 30 300 40H0Z" },
  triangle: { cloth: "M0 0L300 20 0 40Z" },
  rounded: { cloth: "M0 0H280A20 20 0 0 1 280 40H0Z" },
  notched: { cloth: "M0 0H300V10A10 10 0 0 0 300 30V40H0Z" },
  pointed: { cloth: "M0 0H254C282 2 296 14 300 20 296 26 282 38 254 40H0Z" },
  flames: {
    cloth:
      "M0 0H268C282 1 292 3 300 6 290 10 284 12 278 14 288 16 296 19 300 22 290 26 282 28 276 30 286 33 294 36 300 40H0Z",
  },
  scalloped: { cloth: "M0 0H290a5 5 0 0 1 0 10a5 5 0 0 1 0 10a5 5 0 0 1 0 10a5 5 0 0 1 0 10H0Z" },
} as const satisfies Record<string, StreamerArt>;

export type StreamerName = keyof typeof STREAMERS;

export const BANNER_ART = {
  swallowtail: {
    name: "Swallowtail",
    cloth: "M4 0H116V200L60 166 4 200Z",
    streamer: "swallowtail",
  },
  pennant: { name: "Pennant", cloth: "M4 0H116V150L60 214 4 150Z", streamer: "pennant" },
  standard: {
    name: "Standard",
    cloth: "M4 0H116V176H4Z",
    trim: "M5 176h3.4v14h-3.4ZM11 176h3.4v18h-3.4ZM17 176h3.4v14h-3.4ZM23 176h3.4v18h-3.4ZM29 176h3.4v14h-3.4ZM35 176h3.4v18h-3.4ZM41 176h3.4v14h-3.4ZM47 176h3.4v18h-3.4ZM53 176h3.4v14h-3.4ZM59 176h3.4v18h-3.4ZM65 176h3.4v14h-3.4ZM71 176h3.4v18h-3.4ZM77 176h3.4v14h-3.4ZM83 176h3.4v18h-3.4ZM89 176h3.4v14h-3.4ZM95 176h3.4v18h-3.4ZM101 176h3.4v14h-3.4ZM107 176h3.4v18h-3.4ZM113 176h3.4v14h-3.4Z",
    streamer: "fringed",
  },
  tattered: {
    name: "Tattered",
    cloth:
      "M4 0L116 0L116 150L110.5 200.1L105 167.8L98.2 200L91.5 172.3L88.4 185.1L85.2 173L79.6 208.6L74.1 144L69.2 173.3L64.3 159L59 160.7L53.7 147.6L49.6 209.5L45.5 166.8L41.8 203L38.2 144.9L32.7 166.8L27.3 140.1L20.8 171.3L14.3 147.5L9.1 207.1L4 150.1ZM30 70a7 5 20 1 0 14 0a7 5 20 1 0-14 0ZM82 118a5 8 0 1 0 10 0a5 8 0 1 0-10 0ZM40 140l8-6 4 9-9 3Z",
    evenodd: true,
    streamer: "tattered",
  },
  forked: { name: "Forked", cloth: "M4 0H116V214L88 168 60 214 32 168 4 214Z", streamer: "forked" },
  gonfalon: {
    name: "Gonfalon",
    cloth: "M4 0H116V150L100 196 81 150 60 196 39 150 20 196 4 150Z",
    cords: "M20 196v10M60 196v10M100 196v10",
    trim: "M16.5 206h7l-1.5 12h-4ZM56.5 206h7l-1.5 12h-4ZM96.5 206h7l-1.5 12h-4Z",
    streamer: "forked",
  },
  square: {
    name: "Square",
    cloth: "M4 0H116V124H4Z",
    trim: "M5 124h3.4v12h-3.4ZM11 124h3.4v16h-3.4ZM17 124h3.4v12h-3.4ZM23 124h3.4v16h-3.4ZM29 124h3.4v12h-3.4ZM35 124h3.4v16h-3.4ZM41 124h3.4v12h-3.4ZM47 124h3.4v16h-3.4ZM53 124h3.4v12h-3.4ZM59 124h3.4v16h-3.4ZM65 124h3.4v12h-3.4ZM71 124h3.4v16h-3.4ZM77 124h3.4v12h-3.4ZM83 124h3.4v16h-3.4ZM89 124h3.4v12h-3.4ZM95 124h3.4v16h-3.4ZM101 124h3.4v12h-3.4ZM107 124h3.4v16h-3.4ZM113 124h3.4v12h-3.4Z",
    streamer: "fringed",
  },
  triangle: { name: "Triangle", cloth: "M4 0H116L60 216Z", streamer: "triangle" },
  rounded: { name: "Rounded", cloth: "M4 0H116V150A56 56 0 0 1 4 150Z", streamer: "rounded" },
  notched: { name: "Notched", cloth: "M4 0H116V206H86A26 26 0 0 0 34 206H4Z", streamer: "notched" },
  shield: {
    name: "Shield",
    cloth: "M4 0H116V110C116 160 92 192 60 214 28 192 4 160 4 110Z",
    streamer: "pointed",
  },
  war_banner: {
    name: "War banner",
    cloth: "M4 0H116V160L60 188 4 160Z",
    pole: "M56 0h8v218h-8Z",
    streamer: "pennant",
  },
  oriflamme: {
    name: "Oriflamme",
    cloth:
      "M4 0H116V150C114 172 106 188 104 214 96 194 90 182 84 170 82 188 78 200 72 212 68 192 64 180 58 168 54 186 50 198 44 214 40 194 36 182 30 170 28 188 22 200 16 212 12 190 8 172 4 150Z",
    streamer: "flames",
  },
  scalloped: {
    name: "Scalloped",
    cloth:
      "M4 0H116V176a11.2 11.2 0 0 1-22.4 0a11.2 11.2 0 0 1-22.4 0a11.2 11.2 0 0 1-22.4 0a11.2 11.2 0 0 1-22.4 0a11.2 11.2 0 0 1-22.4 0Z",
    streamer: "scalloped",
  },
} as const satisfies Record<string, BannerArt>;
