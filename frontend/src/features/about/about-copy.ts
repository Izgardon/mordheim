/**
 * The words of the public "What it does" page (`/about`), William's deck of 8 Dec 2026 made a page
 * search engines can read. The counts are rounded down, so they stay true as the catalogue grows.
 */

export type Shot = { src: string; alt: string; width: number; height: number; phone?: boolean };

export type Feature = {
  id: string;
  kicker: string;
  title: string;
  points: string[];
  shots: Shot[];
};

export const SITE_URL = "https://thechronicler.co.uk";

export const WHY = [
  "Every Mordheim campaign I’ve run hit the same walls. New players had a mountain to climb before their first game: which book, which list, what am I allowed to buy? Playing anything past the rulebook meant digging through old PDFs and Town Cryers for another campaign’s rules.",
  "And keeping a warband straight was only half of it. Everything that belonged to our campaign, the house rules, the map, who held what, lived in someone’s notes or someone’s head. So I built one place for all of it.",
];

const web = (name: string, alt: string, height: number): Shot => ({
  src: `/about/${name}.webp`,
  alt,
  width: 1600,
  height,
});
const phone = (name: string, alt: string, height: number): Shot => ({
  src: `/about/${name}.webp`,
  alt,
  width: 600,
  height,
  phone: true,
});

export const FEATURES: Feature[] = [
  {
    id: "warband",
    kicker: "The warband page",
    title: "Your warband on one page",
    points: [
      "Heroes, henchmen and hired swords with their profiles, kit, skills and experience.",
      "Gold, rating and resources move with every purchase, sale and battle.",
      "Needs attention lists anything that looks off, like a henchman without his group’s shield.",
      "After a battle, what’s left to do sits beside the roster as a checklist.",
    ],
    shots: [web("roster", "A Reikland warband's roster, with its rating, gold and heroes", 1104)],
  },
  {
    id: "store",
    kicker: "The store",
    title: "It knows what your warband can buy",
    points: [
      "Your warband’s own equipment lists come first, at their prices.",
      "Every item shows its price, rarity and who can buy it.",
      "Rare items take a search roll, rolled in the app or typed in from the table.",
      "Something off your list or over budget is a warning, never a block.",
    ],
    shots: [phone("store", "The store, listing weapons with their prices and rarity", 1000)],
  },
  {
    id: "battle",
    kicker: "Battle mode",
    title: "A card for every model on the table",
    points: [
      "Profile, wounds and standing, knocked down or stunned, at a tap.",
      "Kills record who took whom out of action, and the feed keeps the story.",
      "It prompts the rout test and any random happenings your campaign uses.",
      "Everyone in the battle follows it live on their own phone.",
    ],
    shots: [
      web("battle", "A battle in progress, each side's models with their wounds and kills", 1104),
      phone("m-battle", "The same battle on a phone", 1022),
    ],
  },
  {
    id: "post-battle",
    kicker: "Post battle",
    title: "Injuries, experience, then exploration",
    points: [
      "Only the units taken out of action roll for injuries.",
      "Type in the dice you rolled and it looks up the result.",
      "Experience is suggested, and advances are rolled and applied for you.",
      "Upkeep and missed games are counted when you finish, and nobody waits on anyone else.",
    ],
    shots: [web("post", "The post battle's injuries step with a rolled serious injury", 643)],
  },
  {
    id: "campaign",
    kicker: "The campaign page",
    title: "Everything that’s yours as a group",
    points: [
      "Standings, every battle fought and a chronicle of deaths, level-ups and trades.",
      "Your house rules, campaign rules and charts, all in one place.",
      "A weighted list of your scenarios, with a random draw.",
      "Who plays whom suggests fair games and brings along players who are behind.",
    ],
    shots: [web("overview", "A campaign's standings, battles and chronicle", 1104)],
  },
  {
    id: "map",
    kicker: "The campaign map",
    title: "Districts to fight over",
    points: [
      "Warbands take and hold districts, each with its own rules.",
      "The map is drawn in the app, or upload your own and place the districts yourself.",
      "Encampments work the same way for places a warband holds.",
      "Optional, switched on for each campaign.",
    ],
    shots: [web("map", "The campaign map of the city with its districts and roads", 882)],
  },
  {
    id: "settings",
    kicker: "Every setting in one place",
    title: "Play another campaign without the digging",
    points: [
      "Mordheim, Mutiny in Marienburg, Lustria, Khemri, Border Town Burning, Empire in Flames, The Nemesis Crown, Sartosa, Mousillon, Karak Azgal, Athel Loren and more.",
      "A campaign ticks the settings it plays and only sees those.",
      "Pick a published campaign and its rules and charts come with it.",
    ],
    shots: [web("lists", "The warband lists, each with its setting", 1104)],
  },
  {
    id: "phone",
    kicker: "On your phone",
    title: "Built for the table",
    points: [
      "Install it to your home screen on Android or iPhone.",
      "Your warbands and the rules still open with no signal.",
      "Dice roll on screen in your warband’s colour, and the other players see your rolls.",
    ],
    shots: [phone("m-warband", "A warband page on a phone", 1022)],
  },
];

export const COUNTS: [string, string][] = [
  ["140+", "warband lists"],
  ["21", "settings"],
  ["190+", "scenarios"],
  ["570+", "items"],
  ["600+", "skills"],
  ["530+", "spells and prayers"],
  ["210+", "hired swords and dramatis personae"],
];

export const PRINCIPLES: [string, string][] = [
  [
    "It warns, it never blocks",
    "Over the hero cap, off your list, short on gold? It tells you and lets you carry on. House rules happen.",
  ],
  ["Your dice count", "Every roll the app can make also takes the number you rolled at the table."],
  [
    "Make it your own",
    "Write your own rules, items, skills, scenarios and warband lists for your campaign.",
  ],
];

export const EXTRAS: [string, string][] = [
  [
    "Workshop",
    "Build warbands and lists outside any campaign, share them with a code and bring them into a campaign.",
  ],
  ["Medals", "Units earn accolades like First Blood and Giant Slayer from what they do in battle."],
  [
    "Hall of the Fallen",
    "Dead heroes keep their cards as they stood when they fell, with how they died.",
  ],
  ["Banners", "Each warband raises its own banner, with a sigil and colours of its choosing."],
  ["Print", "A clean black and white roster for anyone who still wants paper."],
  ["Search everything", "One box finds any item, skill, spell or rule your campaign has in play."],
];
