/**
 * The words of the public "What it does" page (`/about`), rewritten from William's brief of 15 Dec
 * 2026 (docs/plans/about-page.md): the group's story told as "we", the building of the app as "I",
 * a guide and tracker used as much or as little as a group likes, something for everyone in the
 * campaign, the three things he's proudest of, and still played at the table. Somewhat
 * enthusiastic, polite, and not themed.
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

export const LEAD =
  "A guide and tracker for your Mordheim campaign. Use it as a simple hub for your warbands and rules, or let it follow every battle, injury and advance. Your group decides how much.";

export const STORY = {
  kicker: "How it started",
  title: "Paper, then spreadsheets, then this",
  paragraphs: [
    "A group of us have been playing Mordheim campaigns together for three years. We started the way most groups do, with paper rosters and a pencil. When those got messy we moved to spreadsheets, and as we tried more homebrew and more of the advanced rules, the spreadsheets grew tabs for extra items, house rules and whatever else we’d agreed that month.",
    "It never quite kept up. Sheets needed reprinting after every game, and someone always remembered the weather roll, or a step of the post battle, halfway through the next game. Rules were awkward to find, so people misread their own warband’s rules and nobody checked. A few stopped playing altogether, because there was too much to remember and too much googling in the middle of a battle.",
    "So I built the Chronicler to keep everything a campaign needs in one place.",
  ],
};

export const AS_YOU_LIKE = {
  kicker: "A guide, not a gatekeeper",
  title: "Use as much or as little of it as you like",
  paragraphs: [
    "At its simplest it’s a hub: everyone’s warband, the rules in play and the standings, kept up to date and on everyone’s phone.",
    "Use more of it and it follows the whole game: every battle model by model, the post battle step by step, and the map and who holds what. That’s where the stories come from, like a hero’s first kill, a rout test that somehow kept passing, or a rivalry that lasts the whole campaign.",
    "Whatever you use, it’s a guide. Over the hero cap, off your list, short on gold? It tells you, then lets you carry on. Your group’s rules always win.",
  ],
};

export const ROLES: [string, string][] = [
  [
    "For the organiser",
    "Change items and prices, add house rules and campaign rules, choose which settings and grade of material are allowed, and switch on a campaign map if you want one.",
  ],
  [
    "For the homebrewer",
    "Write your own warband lists, items, skills and spells, or adjust the book’s. Build warbands in your own workshop and share them with a code.",
  ],
  [
    "For the new player",
    "See every warband, which rules are in play and what each item or skill does, with one search. A more experienced player can help sort out your sheet with you.",
  ],
  [
    "For the storyteller",
    "Units earn medals for what they do in battle, the fallen are remembered, and every warband can write its backstory and fly its own banner.",
  ],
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

/** The three things William is proudest of, each with its own section. */
export const FEATURES: Feature[] = [
  {
    id: "warband",
    kicker: "The warband page",
    title: "Every warband, kept up to date for you",
    points: [
      "Heroes, henchmen and hired swords with their profiles, kit, skills, spells and experience.",
      "Buy, sell and move items between units and the stash, and the gold and rating follow.",
      "When a unit levels up, the advance is rolled and applied for you, or typed in from the dice on the table.",
      "Your warband’s own equipment list comes first in the store, and rare items take their search roll.",
    ],
    shots: [
      web("roster", "A Reikland warband's roster, with its rating, gold and heroes", 1104),
      phone("store", "The store, listing weapons with their prices and rarity", 1000),
    ],
  },
  {
    id: "battle",
    kicker: "The battle tracker",
    title: "Never forget a step again",
    points: [
      "The weather, and any other start-of-game rolls your campaign uses, come up before the battle starts.",
      "Each model’s wounds and status are a tap away, and a new round stands back up whoever was knocked down.",
      "Random happenings and the rout test are prompted when they’re due, with the charts right there.",
      "Every kill goes into a feed the whole table can follow on their own phones, and the best moments are kept.",
      "Afterwards, the post battle walks you through injuries, experience and exploration, only for the units that need it.",
    ],
    shots: [
      web("battle", "A battle in progress, each side's models with their wounds and kills", 1104),
      phone("m-battle", "The same battle on a phone", 1022),
    ],
  },
  {
    id: "settings",
    kicker: "Every warband and setting",
    title: "All the books in one place, and you choose what’s allowed",
    points: [
      "Over 140 warband lists, from the rulebook to Lustria, Khemri, Mutiny in Marienburg, Border Town Burning, Sartosa and more.",
      "Items, skills, spells and hired swords from Broheim, Mordheimer and the campaign supplements, searchable from your phone.",
      "Pick the grade of material your group allows, and everything else stays out of the way.",
      "Choose a published campaign and its rules, charts and scenarios come with it.",
    ],
    shots: [web("lists", "The warband lists, each with its setting", 1104)],
  },
];

export const AT_THE_TABLE = {
  kicker: "On your phone",
  title: "Still played at the table",
  pairs: [
    [
      "Your dice, your table",
      "Every roll the app can make also takes the number you rolled with real dice.",
    ],
    [
      "Or skip the roll",
      "Nothing waits on a roll. Mark a model out of action, add experience or buy an item straight away, and the app keeps up.",
    ],
    ["No signal, no problem", "Your warbands and the rules still open when the signal drops."],
    ["Paper if you want it", "Print a clean roster for anyone who prefers one."],
  ] as [string, string][],
};

export const THANKS = {
  title: "Built on the community’s work",
  text: "The Chronicler wouldn’t exist without the people who’ve kept Mordheim going all these years: Broheim, Mordheimer, and everyone who wrote the campaign supplements and Town Cryer articles. It’s a free, fan-made project with no ads.",
};
