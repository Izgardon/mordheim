/**
 * The words of the public "What it does" page (`/about`), rewritten from William's brief of 15 Dec
 * 2026 (docs/plans/about-page.md): the group's story told as "we", the building of the app as "I",
 * a guide and tracker used as much or as little as a group likes, something for everyone in the
 * campaign, the three things he's proudest of, and still played at the table. Somewhat
 * enthusiastic, polite, and not themed.
 */

export type Shot = {
  src: string;
  alt: string;
  width: number;
  height: number;
  phone?: boolean;
  /** A short looping clip of the real app, `src` its still frame shown before it plays. */
  video?: string;
};

export type Feature = {
  id: string;
  kicker: string;
  title: string;
  points: string[];
  shots: Shot[];
};

export const SITE_URL = "https://thechronicler.co.uk";

export const LEAD =
  "A guide and tracker for Mordheim campaigns. Use it as a simple hub for your warbands and rules, or let it keep track of your battles and post battle steps as well.";

export const PLATFORMS =
  "It works in a browser on your computer and on your phone. We tend to use the computer for the post battle and for looking after our warbands and the campaign, and our phones at the table during battles, but you can do everything on either.";

export const STORY = {
  kicker: "Our story",
  title: "We started on paper",
  paragraphs: [
    "A group of us have been playing Mordheim campaigns together for three years. We started with paper rosters, then moved to spreadsheets when those got messy. As we tried more homebrew and the advanced rules, the spreadsheets kept growing new tabs for extra items and house rules.",
    "It never quite kept up. We had to reprint sheets after every game, and we’d often realise halfway through the next game that nobody had rolled for the weather or finished the post battle. Rules were awkward to find, so people misread their own warband’s rules and nobody checked. A few people stopped playing because there was too much to remember, and too much googling in the middle of a battle.",
    "So I built the Chronicler to keep everything a campaign needs in one place.",
  ],
};

export const AS_YOU_LIKE = {
  kicker: "How you use it",
  title: "Use as much or as little of it as you like",
  paragraphs: [
    "At its simplest, it’s a place for everyone’s warbands, the rules you’re using and the standings, kept up to date and on everyone’s phone.",
    "You can also use it for the whole game. It tracks each battle model by model, walks you through the post battle, and runs a campaign map if you want one. That’s where a lot of the narrative comes from, like a hero’s first kill or a rivalry that runs the whole campaign.",
    "Either way, if you pick something off your list or run short of gold, it warns you and lets you carry on, since every group plays a bit differently.",
  ],
};

export const ROLES: [string, string][] = [
  [
    "For the organiser",
    "You can change items and prices, add house rules and campaign rules, and choose which settings and grades of material are allowed. Both ways of deciding a campaign are fully built in, campaign points with plots and a campaign map with districts to fight over.",
  ],
  [
    "For the homebrewer",
    "Write your own warband lists, items, skills and spells, or change the ones from the books. Your workshop keeps your own warbands, and you can share them with a code.",
  ],
  [
    "For the new player",
    "Every warband and the rules in play are there to look at, and one search finds any item or skill. A more experienced player can also help sort out your warband with you.",
  ],
  [
    "For the storyteller",
    "Units earn medals for what they do in battle, and the fallen are remembered. Each warband can also have a backstory and its own banner.",
  ],
];

const web = (name: string, alt: string, height: number): Shot => ({
  src: `/about/${name}.webp`,
  alt,
  width: 1600,
  height,
});
/** A phone clip recorded on the real app, with its last frame as its poster. */
const clip = (name: string, alt: string): Shot => ({
  src: `/about/clip-${name}.webp`,
  video: `/about/clip-${name}.mp4`,
  alt,
  width: 600,
  height: 1022,
  phone: true,
});

/** The three things William is proudest of, each with its own section. */
export const FEATURES: Feature[] = [
  {
    id: "warband",
    kicker: "The warband page",
    title: "Easily keep track of your warband",
    points: [
      "Your heroes, henchmen and hired swords, with their profiles, kit, skills, spells and experience.",
      "Buy, sell and move items between units and the stash, and your gold and rating update as you go.",
      "When a unit levels up, the app can roll the advance and apply it, or you can type in what you rolled.",
      "The store shows your warband’s own equipment list first, and rare items get their search roll.",
    ],
    shots: [
      web("roster", "A Reikland warband's roster, with its rating, gold and heroes", 1104),
      clip(
        "levelup",
        "Konrad Adler gains experience, rolls an 8 for his advance, then a D6 to pick between Initiative and Leadership, and takes +1 Leadership"
      ),
    ],
  },
  {
    id: "battle",
    kicker: "The battle tracker",
    title: "Reminders for every step of the battle",
    points: [
      "Weather and any other start-of-game rolls your campaign uses come up before the battle starts.",
      "Each model’s wounds and status are a tap away. When a new round starts, knocked down models stand back up.",
      "It reminds you when random happenings or a rout test are due.",
      "Melee and ranged helpers work out what you need to hit, wound and save, with the critical hit charts underneath.",
      "Your campaign’s charts and battle rules, every warband’s rules and the rulebook are a tap away too.",
      "Kills go into a feed everyone can follow on their own phone, and the big moments are saved for the campaign.",
      "Afterwards it walks you through injuries, experience and exploration, and only asks about the units that need it.",
    ],
    shots: [
      web("battle", "A battle in progress, each side's models with their wounds and kills", 1104),
      clip(
        "kill",
        "Nedd shoots Qesh Blackfur out of action, then the same arrow lands on Qesh's card on the other player's phone"
      ),
    ],
  },
  {
    id: "settings",
    kicker: "Every warband and setting",
    title: "Every warband, and you choose what’s allowed",
    points: [
      "Over 140 warband lists, from the rulebook to Lustria, Khemri, Mutiny in Marienburg, Border Town Burning, Sartosa and more.",
      "Items, skills, spells and hired swords from Broheim, Mordheimer and the campaign supplements, all searchable from your phone.",
      "Pick the grade of material your group allows, and the reference pages only show what’s in play.",
      "If you play a published campaign, picking it brings its rules, charts and scenarios with it.",
    ],
    shots: [
      web("lists", "The warband lists, each with its setting", 1104),
      clip(
        "rare",
        "From Felix Hartmann's loadout, the store searches for a rare duelling pistol, finds it and buys it for him"
      ),
    ],
  },
];

export const AT_THE_TABLE = {
  kicker: "On your phone",
  title: "Still played at the table",
  pairs: [
    [
      "Roll your own dice",
      "Anything the app can roll, you can also roll at the table and type in.",
    ],
    [
      "Or skip the roll",
      "Nothing waits on a roll. You can mark a model out of action, add experience or buy an item straight away.",
    ],
    ["Works without signal", "Your warbands and the rules still open when the signal drops."],
    ["Paper if you want it", "Anyone who prefers paper can print a clean roster."],
  ] as [string, string][],
};

export const THANKS = {
  title: "Thanks to the community",
  text: "The Chronicler wouldn’t exist without the people who’ve kept Mordheim going, especially Broheim, Mordheimer and everyone who wrote the campaign supplements and Town Cryer articles. It’s free, fan-made and has no ads.",
};
