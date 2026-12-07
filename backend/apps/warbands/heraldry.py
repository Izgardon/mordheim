"""A warband's heraldry (William, 6 Dec 2026: "a warband choosing their colour and their icon and banner", then "a lot
more options for icons, maybe dual colours between icon and background and then even more flag shapes"): the shape
of its banner and the sigil on it, drawn by the frontend (`features/warbands/heraldry/`), blank while it has raised
none. The banner's field is its `dice_color`; the sigil's colour is its own (blank: bone)."""

from django.db import models


class Banner(models.TextChoices):
    SWALLOWTAIL = "swallowtail", "Swallowtail"
    PENNANT = "pennant", "Pennant"
    STANDARD = "standard", "Standard"
    TATTERED = "tattered", "Tattered"
    FORKED = "forked", "Forked"
    GONFALON = "gonfalon", "Gonfalon"
    SQUARE = "square", "Square"
    TRIANGLE = "triangle", "Triangle"
    ROUNDED = "rounded", "Rounded"
    NOTCHED = "notched", "Notched"
    SHIELD = "shield", "Shield"
    WAR_BANNER = "war_banner", "War banner"
    ORIFLAMME = "oriflamme", "Oriflamme"
    SCALLOPED = "scalloped", "Scalloped"


class Sigil(models.TextChoices):
    # Beasts
    EAGLE = "eagle", "Eagle"
    WOLF = "wolf", "Wolf"
    RAT = "rat", "Rat"
    BOAR = "boar", "Boar"
    BEAR = "bear", "Bear"
    LION = "lion", "Lion"
    GRIFFON = "griffon", "Griffon"
    DRAGON = "dragon", "Dragon"
    RAVEN = "raven", "Raven"
    SERPENT = "serpent", "Serpent"
    BULL = "bull", "Bull"
    STAG = "stag", "Stag"
    HORSE = "horse", "Horse"
    BAT = "bat", "Bat"
    SPIDER = "spider", "Spider"
    GOAT = "goat", "Goat"
    # Death
    SKULL = "skull", "Skull"
    HORNED_SKULL = "horned_skull", "Horned skull"
    CROSSED_BONES = "crossed_bones", "Crossed bones"
    SCYTHE = "scythe", "Scythe"
    HOURGLASS = "hourglass", "Hourglass"
    CHAOS_STAR = "chaos_star", "Chaos star"
    EYE = "eye", "Eye"
    TENTACLE = "tentacle", "Tentacle"
    # Arms
    HAMMER = "hammer", "Hammer"
    CROSSED_SWORDS = "crossed_swords", "Crossed swords"
    AXE = "axe", "Axe"
    SPEAR = "spear", "Spear"
    SHIELD = "shield", "Shield"
    CROWN = "crown", "Crown"
    TOWER = "tower", "Tower"
    CASTLE = "castle", "Castle"
    KEY = "key", "Key"
    ANCHOR = "anchor", "Anchor"
    SHIPS_WHEEL = "ships_wheel", "Ship's wheel"
    MAILED_FIST = "mailed_fist", "Mailed fist"
    COG = "cog", "Cog"
    BURNING_TOWER = "burning_tower", "Burning tower"
    # Faith
    CHALICE = "chalice", "Chalice"
    BOOK = "book", "Book"
    HAND = "hand", "Hand"
    HEART = "heart", "Heart"
    SUN = "sun", "Sun"
    MOON = "moon", "Moon"
    STAR = "star", "Star"
    COMET = "comet", "Comet"
    FLAME = "flame", "Flame"
    # Nature
    ROSE = "rose", "Rose"
    LILY = "lily", "Lily"
    TREE = "tree", "Tree"
    MOUNTAIN = "mountain", "Mountain"
    WYRDSTONE = "wyrdstone", "Wyrdstone"
    TOADSTOOL = "toadstool", "Toadstool"


MAX_HERALDRY = 20
NO_BANNER = "There is no banner called {input}."
NO_SIGIL = "There is no sigil called {input}."
NO_COLOUR = "A colour is a hex colour, such as #f2e7d2."
